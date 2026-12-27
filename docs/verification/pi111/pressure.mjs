// Installed RPC writer, synthetic runtime and controllable drain. No changes to installed code.
import {EventEmitter} from 'node:events';
import assert from 'node:assert/strict';
import {setTimeout as pause} from 'node:timers/promises';
const {routeAgentEvents,AgentEventChannels}=await import('/usr/local/lib/node_modules/@aoliyougei/pi-web-agent-server/dist/routes/events.js');
const path='/internal/v1/api/agent/test/events';
const runtime={currentFrames:()=>[],onEvent:()=>()=>{}};
const channels=new AgentEventChannels(300);const ch=channels.get('test',runtime);
for(let i=0;i<100;i++)ch.buffer.append({type:'diagnostic',text:'x'.repeat(1024)});
async function subscribe(cursor,block){const res=new EventEmitter();res.ids=[];res.writeHead=code=>res.code=code;res.write=text=>{const match=/^id: (\d+)/.exec(text);if(match)res.ids.push(Number(match[1]));return !match||!block(Number(match[1]))};res.destroy=()=>{res.destroyed=true;res.emit('close')};res.end=()=>{res.writableEnded=true;res.emit('close')};await routeAgentEvents({method:'GET',headers:{'last-event-id':String(cursor)}},res,path,'fixture',{open:async()=>runtime},channels);assert.equal(res.code,200);return res}
try{
 const r=await subscribe(1,i=>i===2||i===30);assert.deepEqual(r.ids,[2]);r.emit('drain');assert.equal(r.ids.at(-1),30);r.emit('drain');assert.deepEqual(r.ids,Array.from({length:99},(_,i)=>i+2));r.end();console.log('PASS blocked twice, replay 2..100 in order');
 ch.buffer.append({type:'diagnostic',text:'x'.repeat(8*1024*1024)});const over=await subscribe(99,()=>true);assert.ok(over.destroyed);assert.deepEqual(over.ids,[100]);const resume=await subscribe(100,()=>false);assert.deepEqual(resume.ids,[101]);resume.end();console.log('PASS >8MiB pending closed, resumed from 100 received 101');
 const start=performance.now();const delayed=await subscribe(100,()=>true);await pause(30500);console.log('wait ms',Math.round(performance.now()-start),'destroyed',delayed.destroyed);assert.ok(delayed.destroyed);
}finally{channels.close()}
