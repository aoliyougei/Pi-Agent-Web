// In either isolated RPC container. Only status and public protocol metadata leave the process.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const oauth=process.env.HOME==='/tmp/oh';
const {pid}=await (await fetch('http://127.0.0.1:8081/'+(oauth?'snapshot':'fixture'))).json();
const direct=await fetch('http://127.0.0.1:8080/internal/v1/version',{headers:{authorization:'Bearer '+fs.readFileSync(process.env.PI_AGENT_RPC_TOKEN_FILE,'utf8')}});
const base='http://127.0.0.1:30141/api/';
const web=await fetch(base+'agent/version'),live=await fetch(base+'health/live'),ready=await fetch(base+'health/ready');
const version=await direct.json();assert.deepEqual(await web.json(),version);
assert.deepEqual(version,{protocolVersion:1,serverVersion:'0.5.0',piVersion:'1.11.0',piRevision:'968e93846beaa5c881d32ed95dd8b7be072e323f',capabilities:['extension-ui','custom-ui','remote-files','subagents','session-locks','project-session-discovery']});
const codes=[direct,web,live,ready].map(r=>r.status);assert.deepEqual(codes,[200,200,200,200]);
console.log(JSON.stringify({at:new Date(),pid,uid:process.getuid(),node:process.version,observe:fs.readFileSync(`/proc/${pid}/environ`,'utf8').includes('observe.mjs'),direct:codes[0],web:codes[1],live:codes[2],ready:codes[3],version}));
