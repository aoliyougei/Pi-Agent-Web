import {Session} from 'node:inspector/promises';
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {refreshStoredOAuthCredential} from '/usr/local/lib/node_modules/@earendil-works/pi-ai/dist/auth/resolve.js';
const session=new Session();session.connect();await session.post('Profiler.enable');await session.post('Profiler.startPreciseCoverage',{callCount:true,detailed:true});
let seen=0;await refreshStoredOAuthCredential({modify:(_,fn)=>fn({type:'oauth'})},'fixture',{refresh:async current=>{seen++;return current;}},()=>true,new AbortController().signal);
const dir=process.env.HOME;const reads={};const raw=fs.readSync;fs.readSync=function(fd,...args){const n=raw(fd,...args);if(n){const p=fs.readlinkSync('/proc/self/fd/'+fd);if(p.endsWith('.jsonl')){const ino=fs.fstatSync(fd).ino;const key=[ino,fs.fstatSync(fd).size,args[3]??'seq',n,new Error().stack.split('\n').slice(2,7).map(l=>l.trim().split(' ')[1].split('/').pop()).join(':')].join('|');reads[key]=(reads[key]??0)+1;}}return n};syncBuiltinESMExports();
process.on('SIGUSR2',async()=>{const {result}=await session.post('Profiler.takePreciseCoverage');const calls={};for(const m of result)for(const f of m.functions)if(/^(refreshStoredOAuthCredential|resolveProviderAuth|startRpcSession|createAgentSession|computeSessionStats|addUsage|streamSimple)$/.test(f.functionName)&&f.ranges[0].count)calls[m.url.split('/').pop()+':'+f.functionName]=f.ranges[0].count;
fs.appendFileSync(dir+'/meter',JSON.stringify({seen,calls,reads})+'\n');for(const k in reads)delete reads[k];seen=0;});
