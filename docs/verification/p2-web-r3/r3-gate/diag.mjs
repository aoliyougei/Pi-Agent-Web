// Installed Web, synthetic transport. Hold a real browser fetch until the first connected event.
import assert from 'node:assert/strict';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const cwd='/tmp/fixture', session={id:'web111',cwd,projectRoot:cwd,projectKey:cwd,path:cwd+'/a.jsonl',messageCount:1,firstMessage:'Test',created:'2026-12-26',modified:'2026-12-26'};
const row={id:'d',method:'editor'};
try {
  for(const phase of ['full','summary']) for(const live of [true,false]) {
    const page=await browser.newPage({serviceWorkers:'block'});
    const hit=Promise.withResolvers(),release=Promise.withResolvers(),events=[],errors=[];
    let approvals=0,connected=false;
    page.on('pageerror',e=>errors.push(e.name));
    await page.addInitScript(()=>{
      window.opened=0;
      new MutationObserver(records=>{for(const record of records)for(const el of record.addedNodes){
        if(el.matches?.('[data-extension-dialog]')||el.querySelector?.('[data-extension-dialog]'))window.opened++;
      }}).observe(document,{childList:true,subtree:true});
      window.EventSource=class {readyState=1;constructor(url){if(url.includes('web111/events'))window.stream=this;}close(){this.readyState=2;}};
    });
    await page.route('**/api/**',async route=>{
      const req=route.request(),url=new URL(req.url()),path=url.pathname;
      const json=body=>route.fulfill({json:body});
      if(req.method()!=='GET'){
        if(req.postDataJSON()?.type==='extension_ui_response')approvals++;
        return json({success:true,data:[]});
      }
      if(path==='/api/sessions/web111/state'){
        const full=url.searchParams.get('pendingExtensionUi')==='full';
        const step=full?'full':events.length?'summary':'initial';events.push(step);
        const pendingExtensionUi=full?[{...row,type:'extension_ui_request',title:'Editor'}]:!connected||live?[row]:[];
        if(!connected&&step===phase){hit.resolve();await release.promise;}
        return json({running:true,state:{isStreaming:true,pendingExtensionUi}});
      }
      return json(({
        '/api/cwd/validate':{cwd,projectKey:cwd,projectRoot:cwd},'/api/home':{home:'/home/node'},
        '/api/agent/version':{serverVersion:'0.6.0',piVersion:'1.11.0',capabilities:['project-session-discovery']},
        '/api/agent-backends':{backends:[{id:'default',name:'Fixture',hasToken:true}]},
        '/api/sessions':{sessions:[session],runningSessionIds:[]},'/api/agent/running':{runningSessionIds:[]},
        '/api/sessions/web111':{sessionId:'web111',filePath:session.path,leafId:'a',context:{messages:[],entryIds:[],hasMore:false}},
        '/api/models':{models:{},modelList:[]},'/api/subagents/profiles':{profiles:[]}
      })[path]??{});
    });
    page.on('request',r=>console.log(new URL(r.url()).pathname.split('/').at(-1)));page.on('pageerror',e=>console.log(e.name));await page.goto('http://127.0.0.1:30141/?session=web111');
    await page.waitForFunction(()=>!!window.stream?.onmessage,null,{timeout:6000}).catch(async e=>{console.log({phase,events,errors},await page.evaluate(()=>({stream:!!window.stream,opened:window.opened,ready:document.readyState})));throw e;});
    await Promise.race([hit.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('gate not reached')),5000).unref())]);
    const late=page.waitForRequest(r=>r.url().includes('web111/state')&&!r.url().includes('=full'),{timeout:5000});
    assert.equal(await page.evaluate(()=>window.opened),0);
    connected=true;events.push('connected');
    await page.evaluate(()=>window.stream.onmessage({data:JSON.stringify({type:'connected',sessionId:'web111',isStreaming:true}),lastEventId:''}));
    release.resolve();const response=await (await late).response();assert.equal(response.status(),200);await response.finished();
    if(live)await page.locator('[data-extension-dialog] textarea').waitFor({timeout:5000});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(resolve,200)))));
    const opened=await page.evaluate(()=>window.opened),visible=await page.locator('[data-extension-dialog]').count();
    console.log(JSON.stringify({phase,live,events,opened,visible,approvals,errors}));
    assert.deepEqual(events,phase==='full'?['initial','full','connected','summary']:['initial','full','summary','connected','summary']);
    assert.equal(opened,Number(live));assert.equal(visible,Number(live));assert.equal(approvals,0);assert.deepEqual(errors,[]);
    await page.close();
  }
}finally{await browser.close();}
