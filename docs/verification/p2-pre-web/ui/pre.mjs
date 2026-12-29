// Preflight only. No mock HTTP, synthetic events or injected app code.
import assert from 'node:assert/strict';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
const pair=process.argv[2], rpc=pair==='DB'?'0.6.0':'0.5.0';
assert.ok(['DB','AC'].includes(pair));
const cwd='/tmp/p2/home/project';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const errors=[];
let stage='init';
const log=data=>console.log(JSON.stringify({at:new Date(),stage,...data}));
function check(page){page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.name));}
try{
  for(const [i,name] of [...pair].entries()){
    const origin=`http://127.0.0.1:${30141+i}`;
    const web='AB'.includes(name)?'0.2.11':'0.2.12';
    const page=await browser.newPage({locale:'en-US',viewport:{width:1440,height:900}});check(page);
    for(const reload of [false,true]){
      stage=`${name}:version:${reload}`;
      const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/agent/version');
      if(reload)await page.reload();else await page.goto(origin+'/?cwd='+encodeURIComponent(cwd));
      assert.equal((await response).status(),200);
      for(const label of ['Pi v1.11.0',`pi-agent-rpc v${rpc}`,`pi-agent-web v${web}`])await page.getByText(label,{exact:true}).waitFor();
      assert.deepEqual(errors,[]);log({name,reload,web,rpc,browser:browser.version(),errors});
    }
    stage=`${name}:directory`;
    const api=async(path,body)=>{
      const res=await fetch(origin+'/api/'+path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{});
      log({route:path.split('?')[0],status:res.status});assert.equal(res.status,200);return res.json();
    };
    await api('cwd/validate',{cwd});
    const {modelList}=await api('models?cwd='+encodeURIComponent(cwd));
    const providers=modelList.filter(x=>x.id==='echo'&&['phase2','p2-router'].includes(x.provider)).map(x=>x.provider).sort();
    log({providers});assert.deepEqual(providers,['p2-router','phase2']);
    await page.close();
    if(name!=='D')continue;
    stage='D:dual-init';
    const {sessionId:id}=await api('agent/new',{type:'ensure_session',cwd,provider:'phase2',modelId:'echo'});
    assert.ok(id);log({id});
    await api('agent/'+id,{type:'prompt',cwd,message:'preflight'});
    for(let n=0;n<100;n++){
      const d=await api('sessions/'+id+'?cwd='+encodeURIComponent(cwd));
      if(d.context.messages.some(m=>m.role==='assistant'))break;
      assert.ok(n<99);await new Promise(r=>setTimeout(r,50));
    }
    const peers=[];
    for(let n=0;n<2;n++){
      const p=await browser.newPage({locale:'en-US'});check(p);
      await p.addInitScript(({id,cwd})=>localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd})),{id,cwd});
      await p.goto(origin+'/?session='+id);
      await p.locator('textarea:visible').last().waitFor();
      peers.push(p);
    }
    const state=async()=> (await fetch(`http://127.0.0.1:8092/control/${id}/state`,{method:'POST'})).json();
    const count=async expected=>{for(let n=0;n<100;n++){const rows=await state();if(rows.length===expected)return rows;await new Promise(r=>setTimeout(r,50));}throw Error('stream count');};
    stage='D:dual-native';
    const prior=(await state()).length;
    for(const p of peers){
      const meta=await p.evaluate(({id,cwd})=>new Promise((resolve,reject)=>{
        const s=window.probe=new EventSource(`/api/agent/${id}/events?cwd=${encodeURIComponent(cwd)}`);
        const timer=setTimeout(()=>{s.close();reject(new Error('not ready'))},10000);
        s.onmessage=m=>{const type=JSON.parse(m.data).type;if(type==='connected'){clearTimeout(timer);resolve({type,ready:s.readyState,id:m.lastEventId});}};
      }),{id,cwd});
      log({meta});assert.equal(meta.ready,1);
    }
    const concurrent=await count(prior+2);
    await peers[0].evaluate(()=>window.probe.close());
    const one=await count(prior+1);
    assert.equal(await peers[1].evaluate(()=>window.probe.readyState),1);
    await peers[1].evaluate(()=>window.probe.close());await count(prior);
    assert.deepEqual(errors,[]);log({prior,concurrent:concurrent.length,one:one.length,errors});
    for(const p of peers)await p.close();
  }
  log({preflight:'PASS'});
}catch(e){log({error:e.name,code:e.code,reason:e.message.split('\n')[0].slice(0,90),errors});process.exitCode=1;}
finally{await browser.close();}
