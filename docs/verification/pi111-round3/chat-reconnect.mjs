// Real chat surface; passive EventSource observations. Short and expired controls dispatch disconnects.
import { api, ask, make, cmd, cwd, web, wait, idle, detail } from './api.mjs';
import { chromium } from '/tmp/web-browser/node_modules/playwright/index.mjs';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
const mode = process.argv[2];
assert.ok(['short','intact','overflow','expired'].includes(mode));
async function post(path) {
  const r = await fetch('http://127.0.0.1:'+path,{method:'POST',signal:AbortSignal.timeout(8000)});
  assert.equal(r.status,200); return r.json();
}
const fx = path => post('8087/'+path);
const orig = await api('models-config');
assert.ok(!orig.providers.streamtest);
const cfg = structuredClone(orig);
const p = cfg.providers.joint;
cfg.providers.streamtest = {...p,apiKey:'JOINT_LOCAL_KEY',baseUrl:'http://127.0.0.1:8087/v1',models:[{...p.models[0],contextWindow:10000000,maxTokens:6000000}]};
const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page = await browser.newPage({locale:'en-US',viewport:{width:1400,height:920}});
page.setDefaultTimeout(25000);
const errors = [];
page.on('pageerror', e => errors.push(e.name));
let id;
const control = path => post('8092/control/'+id+'/'+path);
const reveal = page.getByRole('button', {name:/Message content is very large/});
const snapshot = async stage => {
  const data = await page.evaluate(() => {
    const visible = [...document.body.innerText.matchAll(/J10-(\d+)-/g)].map(m=>Number(m[1]));
    const ids = window.track.ids;
    return {large:document.body.innerText.includes('Message content is very large'),visible:visible.length,first:visible[0],last:visible.at(-1),ordered:visible.every((v,i)=>v===i+1),ids:ids.length,lastId:ids.at(-1),continuous:ids.every((v,i)=>!i||v===ids[i-1]+1),cursors:window.track.cursors,heads:window.track.heads,connected:window.track.connected,errors:window.track.errors,done:window.track.done};
  });
  console.log(stage,JSON.stringify(data)); return data;
};
try {
  await api('cwd/validate',{cwd}); await api('models-config',cfg,'PUT');
  id = await make(); await cmd(id,'set_auto_compaction',{enabled:false}); await ask(id,'chat-ready');
  await cmd(id,'set_model',{provider:'streamtest',modelId:'echo'});
  await fx('init/'+id); await wait(async()=> (await fx('info')).rows.some(e=>e.side));
  await page.addInitScript(({id,cwd})=>{
    localStorage.setItem('pi-web:session-cwd:default', JSON.stringify({[id]:cwd}));
    const t = window.track = {ids:[],cursors:[],heads:[],connected:0,errors:[],done:0};
    window.EventSource = class extends EventSource {
      constructor(url,...args) {
        super(url,...args);
        if(!String(url).includes('/agent/'+id+'/events'))return;
        const head=[]; t.heads.push(head);
        t.source=this; t.cursors.push(new URL(url,location.href).searchParams.get('cursor'));
        this.addEventListener('error',()=>t.errors.push(t.ids.at(-1)));
        this.addEventListener('message',e=>{
          const event=JSON.parse(e.data);
          if(head.length<4)head.push([event.type,event.assistantMessageEvent?.type,e.lastEventId]);
          if(event.type==='connected') t.connected++;
          if(event.type==='prompt_done') t.done++;
          if(e.lastEventId) t.ids.push(Number(e.lastEventId));
        });
      }
    };
  },{id,cwd});
  await page.goto(web.slice(0,-4)+'/?session='+id);
  await page.getByText('echo:chat-ready',{exact:true}).first().waitFor();
  const input=page.locator('textarea:visible').last(); await input.fill('stream-check'); await input.press('Enter');
  await wait(async()=> (await fx('info')).active); await fx('emit/1');
  await page.waitForFunction(()=>document.body.innerText.includes('J10-000001-'));
  const initial=await snapshot('initial'); let count=1;
  if(mode==='short'||mode==='expired'){
    if(mode==='expired'){
      assert.equal((await control('pause')).length,1);
      for(let i=0;i<1005;i++)await cmd(id,'set_session_name',{name:'expire-'+i});
    }
    await page.evaluate(()=>{const s=window.track.source;s.close();s.dispatchEvent(new Event('error'))});
  } else if(mode==='overflow') {
    assert.equal((await control('pause')).length,1);
    for(let i=0;i<90;i++){
      count=(await fx('emit/4')).chunks;await delay(35);
      const v=await fx('info'); const conn=v.rows.find(e=>e.kind==='open'&&!e.side).connection;
      const destroy=v.rows.find(e=>e.connection===conn&&e.kind==='destroy');
      if(destroy){console.log('destroy',conn,destroy.origin,count);assert.ok(destroy.origin.some(x=>x.startsWith('write:')));break}
    }
    await control('resume');
  }
  if(mode!=='intact')await page.waitForFunction(n=>window.track.connected>n,initial.connected);
  count=(await fx('emit/1')).chunks;
  const v=await wait(async()=>{const s=await fx('info');return s.frames.length>=initial.ids+count-1+(mode==='expired'?1005:0)&&s});
  const last=v.frames.at(-1)[0]; await page.waitForFunction(n=>window.track.ids.at(-1)>=n,last);
  await page.waitForFunction(n=>document.body.innerText.includes('J10-'+String(n).padStart(6,'0')+'-') || document.body.innerText.includes('Message content is very large'),count,{timeout:5000}).catch(()=>{});
  if (await reveal.isVisible()) await reveal.click();
  const live=await snapshot('before-end');
  const wire=await page.evaluate(()=>window.track.ids);
  if(mode==='expired'){
    assert.ok(live.cursors.length>=3);
    assert.equal(live.cursors.at(-2),String(initial.lastId));
    assert.equal(live.cursors.at(-1),null);
    assert.equal(live.heads.at(-2)[0][0],'resync_required');
    assert.ok(live.heads.at(-1).some(([type])=>type==='message_start'));
    assert.equal(live.lastId,last);
  } else {
    assert.deepEqual(wire,v.frames.map(([n])=>n));
    if(mode!=='intact')assert.equal(Number(live.cursors.at(-1)),live.errors.at(-1));
  }
  assert.equal((await cmd(id,'get_state')).isStreaming,true);
  const refreshed=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/sessions/'+id && r.ok());
  await fx('end'); await idle(id); await page.waitForFunction(()=>window.track.done===1);
  await (await refreshed).finished();
  if (mode === 'overflow') {
    await reveal.waitFor();
    await snapshot('settled-guard');
    await reveal.click();
    await page.waitForFunction(()=>document.querySelector('pre') || document.body.innerText.includes('Message content is very large'));
    await snapshot('after-click');
    if (await reveal.isVisible()) { console.log('guard remounted'); await reveal.click(); }
  }
  await page.waitForFunction(n=>document.body.innerText.includes('J10-'+String(n).padStart(6,'0')+'-'),count);
  const final=await snapshot('settled');
  const msg=(await detail(id)).context.messages.at(-1);
  assert.equal(msg.content[0].text.length,count*49152);
  assert.equal(final.visible,count);assert.ok(final.ordered);assert.deepEqual(errors,[]);
  if(mode!=='expired')assert.ok(final.continuous);
  assert.equal(final.done,1);
  console.log(mode==='expired'?'PASS expired cursor resync and settled UI + detail':'PASS ordered SSE and settled UI + detail',count,id);
  assert.equal(live.visible,count,'in-flight rendered marker count after all SSE deltas');assert.ok(live.ordered);
  console.log('PASS in-flight UI',mode);
} finally {
  await browser.close();
  if(id){await control('resume');await fx('done');if((await fx('info')).active)await fx('end');await idle(id).catch(()=>{})}
  await api('models-config',orig,'PUT');
}
