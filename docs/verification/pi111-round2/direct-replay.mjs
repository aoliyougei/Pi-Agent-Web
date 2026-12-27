// No preload, no paused relay, no Chromium. Direct RPC HTTP/1.1 consumer, data only from local provider.
import {api,make,cmd,ctl,cwd,root,q,wait,idle} from './api.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const fx=async path=>(await fetch('http://127.0.0.1:8087/'+path,{method:'POST'})).json();
const {pid}=await ctl('fixture');assert.ok(!readFileSync(`/proc/${pid}/environ`,'utf8').includes('observe.mjs'));
const auth='Bearer '+readFileSync(root+'/token','utf8').trim();
await api('cwd/validate',{cwd});const cfg=await api('models-config');const orig=structuredClone(cfg);assert.ok(!cfg.providers.streamtest);
cfg.providers.streamtest={...cfg.providers.joint,baseUrl:'http://127.0.0.1:8087/v1',apiKey:'JOINT_LOCAL_KEY',models:[{...cfg.providers.joint.models[0],contextWindow:10000000,maxTokens:6000000}]};let id;
async function probe(cursor,expected){
 const ac=new AbortController();const timer=setTimeout(()=>ac.abort(),4500);const ids=[];let status=null,code=null;
 try{const r=await fetch(`http://127.0.0.1:8080/internal/v1/api/agent/${id}/events${q}`,{headers:{authorization:auth,'last-event-id':String(cursor)},signal:ac.signal});status=r.status;
 if(!r.ok)code=(await r.json()).error?.code;
 else{let text='';for await(const raw of r.body){text+=Buffer.from(raw).toString();const parts=text.split('\n\n');text=parts.pop();for(const part of parts){const m=/^id: (\d+)/.exec(part);if(m)ids.push(Number(m[1]))}if(ids.at(-1)===expected)break}}
 }catch(e){code=e.cause?.code??e.name}finally{clearTimeout(timer);ac.abort()}
 console.log(JSON.stringify({cursor,status,code,count:ids.length,first:ids[0],last:ids.at(-1),expected}));return code==='resync_required'||(status===200&&ids.length===expected-cursor&&ids.every((v,i)=>v===cursor+i+1));
}
try{
 await api('models-config',cfg,'PUT');id=await make('streamtest');console.log('no preload pid',pid,'session',id);await cmd(id,'set_auto_compaction',{enabled:false});await fx('init/'+id);await cmd(id,'prompt',{message:'bounded-direct'});await wait(async()=>(await fx('info')).active);
 for(let i=0;i<23;i++){await fx('emit/8');await new Promise(r=>setTimeout(r,55))}
 const {frames}=await wait(async()=>{const s=await fx('info');return s.frames.length>=184&&s});const last=frames.at(-1)[0];assert.ok(frames.every(([n],i)=>n===frames[0][0]+i));
 for(const count of [160,180])console.log('last frames',count,'total bytes',frames.slice(-count).reduce((s,[,n])=>s+n,0));
 assert.ok(await probe(last-160,last));const results=[];for(let i=0;i<2;i++)results.push(await probe(last-180,last));assert.ok(await probe(last-160,last));assert.ok(results.every(Boolean),'retained cursor did not replay or resync');
}finally{await fx('done');if((await fx('info')).active)await fx('end');if(id)await idle(id);await api('models-config',orig,'PUT')}
