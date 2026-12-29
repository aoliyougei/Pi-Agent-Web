// External preload for an isolated diagnostic process only. No network listener.
import {Session} from 'node:inspector/promises';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {refreshStoredOAuthCredential} from '/usr/local/lib/node_modules/@earendil-works/pi-ai/dist/auth/resolve.js';
const probe=new Session();probe.connect();await probe.post('Profiler.enable');
await probe.post('Profiler.startPreciseCoverage',{callCount:true,detailed:true});
let seen=0;
await refreshStoredOAuthCredential({modify:(_,fn)=>fn({type:'oauth'})},'fixture',{refresh:async current=>{seen++;return current}},()=>true,new AbortController().signal);
assert.equal(seen,1);
let sequence=0;
async function cut(){
 const {result}=await probe.post('Profiler.takePreciseCoverage');const counts={};
 for(const mod of result)for(const fn of mod.functions){
  if(!/^(SessionRuntime|startRpcSession|createAgentSession|refreshStoredOAuthCredential|resolveProviderAuth|authResolution|streamSimple|computeSessionStats|addUsage)$/.test(fn.functionName))continue;
  const count=fn.ranges[0].count;if(!count)continue;
  const key=mod.url.split('/').at(-1)+':'+fn.functionName;
  counts[key]=(counts[key]??0)+count;
 }
 fs.appendFileSync('/tmp/j/cuts',JSON.stringify({pid:process.pid,sequence:sequence++,at:Date.now(),seen,counts})+'\n',{mode:0o600});seen=0;
}
await cut();process.on('SIGUSR2',cut);
