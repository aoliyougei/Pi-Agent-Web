import {api,ask,make,cmd,cwd,web,q,wait,idle} from './api.mjs';
import { chromium } from '/tmp/web-browser/node_modules/playwright/index.mjs';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mode=process.argv[2];assert.ok(['A','B','C'].includes(mode));
const fetchState=async(url)=>{const r=await fetch(url,{method:'POST',signal:AbortSignal.timeout(5000)});assert.equal(r.status,200,url);return r.json()};
const fixture=path=>fetchState('http://127.0.0.1:8087/'+path);
const cfg=await api('models-config');const orig=structuredClone(cfg);assert.ok(!cfg.providers.streamtest);
await api('cwd/validate',{cwd});cfg.providers.streamtest={...cfg.providers.joint,apiKey:'JOINT_LOCAL_KEY',baseUrl:'http://127.0.0.1:8087/v1',models:[{...cfg.providers.joint.models[0],contextWindow:10000000,maxTokens:6000000}]};
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let id,conn;
const control=action=>fetchState('http://127.0.0.1:8092/control/'+id+'/'+action);
const info=async()=>{const data=await fixture('info');const a=data.rows.filter(e=>e.connection===conn);const block=a.findLast(e=>e.kind==='drain'||e.ok===false);return {...data,a,block,destroy:a.find(e=>e.kind==='destroy')}};
try{
 await api('models-config',cfg,'PUT');id=await make('streamtest');const b=await make();console.log(mode,id,'B',b);for(const sid of [id,b])await cmd(sid,'set_auto_compaction',{enabled:false});
 await fixture('init/'+id);await wait(async()=>(await info()).rows.some(e=>e.side));
 const page=await browser.newPage();await page.goto(web+'/health/live');
 await page.evaluate(({url,cwd,id})=>{
   window.ids=[];window.markers=[];window.log=[];window.openSSE=()=>{
    const last=window.ids.at(-1);const s=new EventSource(url+(last?'&cursor='+last:''));window.s=s;
    s.onerror=()=>{window.log.push(['error',window.ids.at(-1)]);s.close();if(!window.retried){window.retried=true;window.openSSE()}};
    s.onmessage=e=>{const d=JSON.parse(e.data);if(d.type==='connected'||d.type==='resync_required'||d.type==='prompt_done')window.log.push([d.type,e.lastEventId]);if(e.data&&d.type!=='connected'&&e.lastEventId)window.ids.push(Number(e.lastEventId));
      if(d.assistantMessageEvent?.type==='text_delta')for(const m of d.assistantMessageEvent.delta.matchAll(/J10-(\d+)-/g))window.markers.push(Number(m[1]));};
   };window.openSSE();
 },{url:web+'/agent/'+id+'/events'+q,cwd,id});
 await page.waitForFunction(()=>window.log.length>0);conn=(await info()).rows.find(e=>e.kind==='open'&&!e.side).connection;
 await cmd(id,'prompt',{message:'J10 bounded probe'});await wait(async()=>(await info()).active);
 await fixture('emit/1');await page.waitForFunction(()=>window.ids.length>=4);const paused=await control('pause');assert.equal(paused.length,1);
 let v;
 for(let i=0;i<64;i++){
   await fixture('emit/4');await delay(28);v=await info();if(v.destroy)throw Error('early destroy');
   if(v.block?.ok===false){await delay(160);v=await info();if(v.block?.ok===false)break}
 }
 console.log('blocked',v.chunks,v.block,'side frames',v.frames.length);assert.equal(v.block?.ok,false);
 const N=v.block.id;const start=v.block.ms;const startBytes=paused[0].bytes;
 assert.equal((await control('state'))[0].bytes,startBytes);
 const checkB=async()=>{const r=await ask(b,'B-'+mode);assert.equal(r.at(-1).content[0].text,'echo:B-'+mode);console.log('B ok',Date.now())};await checkB();
 if(mode==='A'){
   const count=v.frames.length;await fixture('emit/2');
   await wait(async()=>(await info()).frames.length>=count+2);
 }
 if(mode==='B')for(let i=0;i<56;i++){await fixture('emit/4');await delay(20);v=await info();if(v.destroy)break}
 if(mode==='C'){await delay(30050);}
 await delay(200);v=await info();console.log('before resume',v.chunks,v.destroy,v.block?.id,'witness',v.frames.length);
 assert.equal(v.block.id,N);assert.equal(v.block.ms,start);assert.equal((await control('state'))[0].bytes,startBytes);
 const bytes=v.frames.filter(([i])=>i>N).reduce((sum,[,n])=>sum+n,0);
 console.log('estimated following bytes',bytes,'elapsed ms',v.destroy ? v.destroy.ms-start : 'not destroyed');
 if(mode==='A'){assert.ok(!v.destroy);assert.ok(bytes<8388608)}else{
  assert.ok(v.destroy?.origin.some(x=>x.includes('fail')));assert.ok(v.a.some(e=>e.kind==='close'));
  if(mode==='B'){assert.ok(bytes>8388608);assert.ok(v.destroy.ms-start<30000)}else{assert.ok(bytes<8388608);assert.ok(v.destroy.ms-start>=29950)}
 }
 await control('resume');
 if(mode!=='A')await page.waitForFunction(()=>window.log.filter(([type])=>type==='connected').length===2,null,{timeout:15000});
 await page.waitForFunction(([n,c])=>window.ids.at(-1)>=n && window.markers.length>=c,[v.frames.at(-1)[0],v.chunks],{timeout:12000});
 const live=await page.evaluate(()=>({ids:window.ids,markers:window.markers,log:window.log}));console.log('browser',live.ids.length,live.markers.length,live.log);
 const ids=v.frames.map(([i])=>i);assert.deepEqual(ids,Array.from({length:ids.length},(_,i)=>ids[0]+i));assert.deepEqual(live.ids,ids);assert.deepEqual(live.markers,Array.from({length:v.chunks},(_,i)=>i+1));
 if(mode==='A')assert.ok((await info()).a.some(e=>e.kind==='drain'&&e.ms>start));
 const end=await info();const side=end.rows.find(e=>e.side).connection;const writes=end.rows.filter(e=>e.connection===side&&e.id);
 assert.ok(v.frames.every(([i,n])=>writes.some(e=>e.id===i&&e.bytes===n)));
 console.log('PASS witness vs browser, continuous IDs and markers, side write byte counts');
}finally{
 if(id){await control('resume').catch(()=>{});const v=await info();const client=await browser.contexts()[0]?.pages()[0]?.evaluate(()=>({ids:window.ids,markers:window.markers,log:window.log})).catch(()=>null);fs.writeFileSync(`/tmp/j10-${mode}.json`,JSON.stringify({mode,id,conn,chunks:v.chunks,rows:v.rows,frames:v.frames,client})+'\n');console.log('client summary',client?.ids?.length,client?.log);await fixture('done');await browser.close();if(v.active)await fixture('end');await idle(id).catch(()=>{});}else await browser.close();
 await api('models-config',orig,'PUT');
}
