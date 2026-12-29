// Diagnostic group only. V8 precise block counts + target inode read offsets, no product source changes.
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {Session} from 'node:inspector/promises';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const scale=process.argv[2],cwd='/tmp/p2-ja/'+scale,file=cwd+'/.pi/sessions/fixture.jsonl',id='p2-scale-'+scale;
process.env.HOME='/tmp/p2-ja';process.env.PI_CODING_AGENT_DIR='/tmp/p2-ja/agent';
const inode=fs.statSync(file), offsets=new Map();let reads=[];
const match=fd=>{const s=fs.fstatSync(fd);return s.ino===inode.ino&&s.dev===inode.dev;};
const {openSync,readSync,closeSync}=fs;
fs.openSync=function(...args){const fd=openSync(...args);if(match(fd)) offsets.set(fd,0);return fd;};
fs.closeSync=function(fd){offsets.delete(fd);return closeSync(fd);};
fs.readSync=function(fd,...args){const n=readSync(fd,...args);if(n&&offsets.has(fd)){const pos=args[3]??offsets.get(fd); reads.push(['sync',pos,n]);if(args[3]==null) offsets.set(fd,pos+n);}return n;};
const open=fs.promises.open;
fs.promises.open=async function(...args){const h=await open(...args);if(match(h.fd)){const stream=h.createReadStream.bind(h);h.createReadStream=(...opts)=>{const r=stream(...opts);let pos=opts[0]?.start??0;r.on('data',chunk=>{const n=Buffer.byteLength(chunk);reads.push(['stream',pos,n]);pos+=n;});return r;};}return h;};
syncBuiltinESMExports();
const root='/usr/local/lib/node_modules/@aoliyougei/pi-web-agent-server/dist';
const {createAgentServer}=await import(root+'/server.js');const {createAgentRouteAdapter}=await import(root+'/runtime/agent-adapter.js');const {getRpcSession}=await import(root+'/runtime/session-runtime.js');
const token=randomUUID(),app=createAgentServer({token,version:{protocolVersion:1},agent:createAgentRouteAdapter()});
const inspector=new Session();inspector.connect();const post=(...a)=>inspector.post(...a);
await post('Profiler.enable');await post('Profiler.startPreciseCoverage',{callCount:true,detailed:true});
await app.listen('127.0.0.1',0);
const base=`http://127.0.0.1:${app.address().port}/internal/v1/api/`;
const query='?cwd='+encodeURIComponent(cwd);
const baseSize=inode.size,pre=scale==='S'?2:1;
async function phase(name,path,body,want){
  reads=[];await post('Profiler.takePreciseCoverage');const size=fs.statSync(file).size;
  const res=await fetch(base+path,{headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});assert.equal(res.status,200);const data=await res.json();
  const {result}=await post('Profiler.takePreciseCoverage');const mod=result.find(x=>x.url.endsWith('/dependencies/session-stats.js'));
  const counts=mod?.functions.find(f=>f.functionName==='computeSessionStats')?.ranges.map(x=>x.count)??[];
  const ranges=[];for(const [method,pos,n] of reads){let prev=ranges.at(-1);if(prev&&prev[0]===method&&prev[1]+prev[2]===pos)prev[2]+=n;else ranges.push([method,pos,n]);}
  const calls={}; for(const m of result) for(const f of m.functions) if(/^(startRpcSession|createAgentSession|streamSimple|stream|refreshToken|refreshOAuthToken|modify|sliceActiveBranch|buildSessionContext|getSessionSettings)$/.test(f.functionName)&&f.ranges[0].count) calls[m.url.split('/').pop()+':'+f.functionName]=f.ranges.slice(0,3).map(r=>r.count);
  console.log(JSON.stringify({name,scale,calls,size,inode:inode.ino,ranges,counts,live:!!getRpcSession(id)}));
  if(want!=null)assert.equal(counts[0]??0,want);if(want)assert.equal(counts[1],1+({S:1000,L:100000,G:10000,X:10000,H:10000,M:10000})[scale]+(size-baseSize)/132+pre);return data.context?.oldestEntryId;
}
try{
  await phase('validate','cwd/validate',{cwd},0);
  const start=fs.statSync(file).mtimeMs;
  const cursor=await phase('detail','sessions/'+id+query+'&tail=10',null,1);
  assert.ok(cursor);const page='sessions/'+id+'/context'+query+'&tail=50&before=';
  const prev=await phase('cold-page',page+cursor,null,0);assert.ok(prev&&prev!==cursor);
  await phase('minimal','sessions/'+id+'/state'+query,null,0);
  await phase('passive','sessions/'+id+'/state'+query+'&pendingExtensionUi=full',null,0);
  await phase('list','sessions'+query+'&force=1',null,0);
  assert.equal(fs.statSync(file).mtimeMs,start);assert.equal(!!getRpcSession(id),false);
  await phase('open','agent/'+id,{cwd,type:'get_state'},0);
  await phase('hot-page',page+cursor,null,0);await phase('hot-page2',page+prev,null,0);
  await phase('hot-full','sessions/'+id+'/state'+query+'&pendingExtensionUi=full',null,0);
  await phase('stats','agent/'+id,{cwd,type:'get_session_stats'},1);
  await phase('live-detail','sessions/'+id+query,null,1);
}finally{inspector.disconnect();await getRpcSession(id)?.shutdown();await app.close();}
