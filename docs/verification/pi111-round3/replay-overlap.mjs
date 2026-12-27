// Disposable RPC container. Real SDK + loopback HTTP provider, no changes to delivered code.
import { api, cmd, ctl, make, idle, wait, root, web, q, cwd } from './api.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { get } from 'node:http';
import { once } from 'node:events';
const fx = async path => {
  const r = await fetch('http://127.0.0.1:8087/'+path, {method:'POST',signal:AbortSignal.timeout(5000)});
  assert.equal(r.status,200); return r.json();
};
await api('cwd/validate',{cwd});
const orig=await api('models-config'); assert.ok(!orig.providers.streamtest);
const cfg=structuredClone(orig), p=cfg.providers.joint;
cfg.providers.streamtest={...p,apiKey:'JOINT_LOCAL_KEY',baseUrl:'http://127.0.0.1:8087/v1',models:[{...p.models[0],contextWindow:10000000,maxTokens:6000000}]};
const active=new Set(); let id;
const path=()=>'/agent/'+id+'/events'+q;
async function open(direct,cursor){
  const req=get((direct?'http://127.0.0.1:8080/internal/v1/api':web)+path()+(direct||cursor==null?'':'&cursor='+cursor),{
    headers:direct?{authorization:'Bearer '+readFileSync(root+'/token','utf8').trim(),'last-event-id':String(cursor)}:{},signal:AbortSignal.timeout(30000)});
  const [res]=await once(req,'response');
  assert.equal(res.statusCode,200);active.add(res);res.on('close',()=>active.delete(res));return res;
}
async function read(res,last,snapshot=false){
  let text='', start=0,bytes=0;const ids=[],markers=[];
  for await(const raw of res){
    text+=raw.toString('latin1');let idx;
    while((idx=text.indexOf('\n\n',start))>=0){
      const frame=text.slice(0,idx);text=text.slice(idx+2);start=0;
      const data=frame.split('\n').find(x=>x.startsWith('data: '));if(!data)continue;
      const event=JSON.parse(data.slice(6));
      if(snapshot && event.type==='message_start'){
        const value=event.message.content[0].text;
        assert.equal(value.length,last*49152);assert.ok(frame.length>8388608);
        assert.deepEqual([...value.matchAll(/J10-(\d+)-/g)].map(m=>Number(m[1])),Array.from({length:last},(_,i)=>i+1));
        console.log('PASS E Web snapshot',frame.length+2,'bytes',last,'markers');return;
      }
      if(!frame.startsWith('id: '))continue;
      const n=Number(frame.split('\n')[0].slice(4));ids.push(n);bytes+=frame.length+2;
      const delta=event.assistantMessageEvent;
      if(delta?.type==='text_delta')markers.push(Number(delta.delta.slice(4,10)));
      if(n===last)return {ids,markers,bytes};
    }
    start=Math.max(0,text.length-1);
  }
  throw Error('early close');
}
try {
  await api('models-config',cfg,'PUT');id=await make('streamtest');await cmd(id,'set_auto_compaction',{enabled:false});
  await fx('init/'+id);await wait(async()=> (await fx('info')).rows.some(e=>e.side));
  await cmd(id,'prompt',{message:'bounded-overlap'});await wait(async()=> (await fx('info')).active);
  for(let i=0;i<23;i++){await fx('emit/8');await delay(50)}
  await wait(async()=> (await fx('info')).frames.at(-1)?.[0]===191);
  const slow=await open(true,11);slow.pause();await delay(300);
  const rows=(await fx('info')).rows;
  const connection=rows.find(e=>!e.side && e.kind==='open' && e.cursor===11).connection;
  const blocked=rows.findLast(e=>e.connection===connection && (e.kind==='drain'||e.ok===false));
  assert.equal(blocked.ok,false);assert.ok(blocked.id<191);
  for(const n of [8,8,4]){await fx('emit/'+n);await delay(45)}
  const v=await wait(async()=>{const s=await fx('info');return s.frames.at(-1)?.[0]===211&&s});
  assert.ok(!v.rows.some(e=>e.connection===connection && e.ms>blocked.ms && ['drain','destroy'].includes(e.kind)));
  console.log('F real SDK',id,connection,'paused at',blocked.id,'history through 191, witness through 211');
  const replay=await read(slow,211);
  assert.deepEqual(replay.ids,Array.from({length:200},(_,i)=>i+12));
  assert.deepEqual(replay.markers,Array.from({length:200},(_,i)=>i+5));
  const after=(await fx('info')).rows.filter(e=>e.connection===connection);
  assert.ok(after.some(e=>e.kind==='drain'&&e.ms>blocked.ms));
  console.log('PASS F direct 12..211 ordered markers 5..204',replay.bytes,'bytes, drains',after.filter(e=>e.kind==='drain').length);
  await read(await open(false),204,true);
  const abort=await open(false,11);const readFirst=await once(abort,'data');assert.ok(readFirst[0].length>0);abort.destroy();
  await wait(async()=>{const s=await fx('info');const c=s.rows.findLast(e=>e.kind==='open'&&e.cursor===11);return c&&c.connection!==connection&&s.rows.some(e=>e.connection===c.connection&&e.kind==='close')});
  await fx('emit/1');await wait(async()=> (await fx('info')).frames.at(-1)[0]===212);
  const again=await read(await open(false,211),212);assert.deepEqual(again.ids,[212]);assert.deepEqual(again.markers,[205]);
  console.log('PASS G Web peer disconnected; close observed at RPC; new Web peer received 212');
  await fx('done');await fx('end');await idle(id);
  const result=await read(await open(false,212),217);
  assert.deepEqual(result.ids,[213,214,215,216,217]);assert.ok(result.bytes>2*8388608);
  console.log('PASS E Web large final replay 213..217 bytes',result.bytes);
} finally {
  for(const res of active)res.destroy();
  if(id){await fx('done');if((await fx('info')).active)await fx('end');await idle(id).catch(()=>{})}
  await api('models-config',orig,'PUT');
}
