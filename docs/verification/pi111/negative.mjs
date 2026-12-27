// Extra Web process, same image and token file, negative version fixture only.
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
const version=await (await fetch('http://127.0.0.1:30141/api/agent/version')).json();let override={};
const server=createServer(async(req,res)=>{const r=await fetch('http://127.0.0.1:8080/internal/v1/version',{headers:{authorization:req.headers.authorization}});res.writeHead(r.status,{'content-type':'application/json'});res.end(JSON.stringify({...await r.json(),...override}))});server.listen(8091,'127.0.0.1');
const proc=spawn(process.execPath,['server.js'],{env:{...process.env,PI_AGENT_RPC_URL:'http://127.0.0.1:8091',PI_AGENT_RPC_TOKEN_FILE:'/tmp/web.token',HOSTNAME:'127.0.0.1',PORT:'30145'},stdio:'ignore'});
try{const url='http://127.0.0.1:30145/api/agent/version';for(let i=0;i<60;i++){if(await fetch(url).catch(()=>null))break;await new Promise(r=>setTimeout(r,100))}
for(const [name,patch,status] of [['base',{},200],['version',{piVersion:'1.11.1'},503],['protocol',{protocolVersion:2},503],...version.capabilities.map(c=>['without '+c,{capabilities:version.capabilities.filter(v=>v!==c)},c==='project-session-discovery'?200:503])]){override=patch;const r=await fetch(url);console.log(name,r.status);assert.equal(r.status,status)}}finally{proc.kill();server.close()}
