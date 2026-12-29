// Docker only. Fresh process per cold sample. No product imports or preloads.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, openSync, writeSync, closeSync, readFileSync, writeFileSync, unlinkSync, statSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
const [version, scales='SMLHX', repeat] = process.argv.slice(2);
const report = data => console.log(JSON.stringify(data));
const home='/tmp/p2-ja', agent=home+'/agent', base='http://127.0.0.1:18743/internal/v1';
mkdirSync(agent,{recursive:true});
const token=randomUUID(), tokenPath=home+'/'+randomUUID();
writeFileSync(tokenPath,token,{flag:'wx',mode:0o400});
const read=path=>readFileSync(path,'utf8');
const cpu=()=>Number(read('/sys/fs/cgroup/cpu.stat').match(/usage_usec (\d+)/)[1]);
async function request(path, body) {
  const res=await fetch(base+path,{headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(90000)});
  assert.equal(res.status,200,path.split('?')[0]+': '+res.status);
  return res.json();
}
function generate(scale) {
  const count={S:1000,M:10000,L:100000,H:10000,X:10000}[scale];
  const cwd=home+'/'+scale, dir=cwd+'/.pi/sessions';
  mkdirSync(dir,{recursive:true});
  const file=dir+'/fixture.jsonl', id='p2-scale-'+scale, timestamp='2026-12-01T00:00:00.000Z';
  const hash=createHash('sha256'), fd=openSync(file,'w');
  function line(data){const text=JSON.stringify(data)+'\n';hash.update(text);assert.equal(writeSync(fd,text),text.length);}
  line({type:'session',version:3,id,cwd,timestamp});
  const pad='x'.repeat(({H:10000,X:52000})[scale]??0);
  let parentId='ffffffff';
  line({type:'thinking_level_change',id:parentId,parentId:null,timestamp,thinkingLevel:'off'});
  for(let i=0;i<count;i++){
    const key=i.toString(16).padStart(8,'0');
    const cost=[{total:0,totalFromProvider:true},{total:0.125},undefined,{total:0.25,totalFromProvider:true}][i%4];
    line({type:'usage',id:key,parentId,timestamp,kind:i%2?'fixture':'cache_warm',provider:'offline',model:'echo'+(i%64),note:pad,usage:{input:1,output:2,cacheRead:3,cacheWrite:4,totalTokens:10,cost}});
    parentId=key;
  }
  closeSync(fd);
  report({scale,count,bytes:statSync(file).size,hash:hash.digest('hex')});
  return {id,cwd,file,count};
}
function verify(stats,n){
  assert.equal(stats.cost,n/4*0.375);
  assert.deepEqual(stats.tokens,{input:n,output:n*2,cacheRead:n*3,cacheWrite:n*4,total:n*10});
  const b=stats.usageBreakdown;
  if(version==='0.5.0') return assert.equal(b,undefined);
  assert.deepEqual(b.costCoverage,{knownCount:n*3/4,missingCount:n/4});
  assert.equal(b.byModel.length,64);assert.equal(b.byPurpose.length,2);
  for(const group of [b.byModel,b.byPurpose]){
    for(const [key,want] of Object.entries({input:n,output:2*n,cacheRead:3*n,cacheWrite:4*n,totalTokens:10*n,usageCount:n,missingCostCount:n/4,cost:n/4*0.375})) assert.equal(group.reduce((s,x)=>s+(x[key]??0),0),want);
  }
}
async function sample(scale,fixture,run){
  const {id,cwd,count,file}=fixture;
  const child=spawn('pi-agent-rpc',[],{cwd,stdio:'ignore',env:{...process.env,HOME:home,PI_CODING_AGENT_DIR:agent,PI_AGENT_RPC_TOKEN_FILE:tokenPath,PI_AGENT_RPC_HOST:'127.0.0.1',PI_AGENT_RPC_PORT:'18743'}});
  const proc=path=>read(`/proc/${child.pid}/${path}`);
  const io=()=>Number(proc('io').match(/rchar: (\d+)/)[1]);
  const peak=()=>Number(proc('status').match(/VmHWM:\s+(\d+)/)[1]);
  try {
    for(let i=0;i<400;i++){
      if(child.exitCode!==null || child.signalCode) throw Error('early exit');
      if(await fetch(base+'/health/live').then(r=>r.ok,()=>false)) break;
      await wait(50);
    }
    const actual=await request('/version');assert.equal(actual.serverVersion,version);
    if(!run) report({scale,actual});
    await request('/api/cwd/validate',{cwd});
    const before=statSync(file);
    async function measure(kind,index,fn){
      const bytes=io(), startCPU=cpu(), start=performance.now();
      const stats=await fn();
      const ms=performance.now()-start, cpuMs=(cpu()-startCPU)/1000, rchar=io()-bytes;
      verify(stats,count);
      report({scale,run,kind,index,ms,cpuMs,rchar,peakKiB:peak()});
    }
    await measure('cold',0,async()=> (await request(`/api/sessions/${id}?cwd=${encodeURIComponent(cwd)}&tail=10`)).stats);
    assert.equal(statSync(file).mtimeMs,before.mtimeMs);
    if(run===0){
      const cmd=async type=>(await request(`/api/agent/${id}`,{cwd,type})).data;
      await cmd('get_state');
      const opened=statSync(file);
      report({scale,openDelta:opened.size-before.size});
      const get=()=>cmd('get_session_stats');
      for(let i=-2;i<20;i++) await measure('hot',i,get);
      assert.equal(statSync(file).mtimeMs,opened.mtimeMs);
    }
  }finally{
    if(child.exitCode===null && !child.signalCode){const done=once(child,'exit');child.kill('SIGTERM');await done;}
  }
}
try {
  for(const scale of scales){
    const fixture=generate(scale);
    for(let i=Number(repeat??(scale==='X'?2:5))-1;i>=0;i--) await sample(scale,fixture,i);
  }
} finally {unlinkSync(tokenPath);}
