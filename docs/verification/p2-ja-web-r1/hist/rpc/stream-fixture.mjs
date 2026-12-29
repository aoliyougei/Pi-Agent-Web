// RPC container only. One bounded loopback provider stream and one direct, continuously read witness.
import { createServer } from 'node:http';
import fs from 'node:fs';
import { root,q } from './api.mjs';
import assert from 'node:assert/strict';
let provider, chunks=0, id, witness, frames=[];
const rows=()=>fs.readFileSync('/tmp/r2-http.ndjson','utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(e=>e.session===id);
const send=(text,end=false)=>provider.write('data: '+JSON.stringify({id:'r2',object:'chat.completion.chunk',choices:[{index:0,delta:end?{}:{role:'assistant',content:text},finish_reason:end?'stop':null}]})+'\n\n');
async function side(signal){
 const res=await fetch('http://127.0.0.1:8080/internal/v1/api/agent/'+id+'/events'+q,{signal,headers:{'user-agent':'r2-observer',authorization:'Bearer '+fs.readFileSync(root+'/token','utf8').trim()}});
 assert.equal(res.status,200);let rest=Buffer.alloc(0);
 for await(const raw of res.body){rest=Buffer.concat([rest,raw]);let p;while((p=rest.indexOf('\n\n'))>=0){const n=/^id: (\d+)/.exec(rest.subarray(0,48).toString());if(n)frames.push([Number(n[1]),p+2,Date.now()]);rest=rest.subarray(p+2)}}
}
createServer(async(req,res)=>{
 const json=x=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(x))};
 const path=req.url.slice(1);
 if(path==='v1/chat/completions'){
   for await(const data of req)void data;
   if(provider?.writableEnded===false){res.writeHead(400);return res.end()}
   chunks=0;provider=res;res.writeHead(200,{'content-type':'text/event-stream'});res.flushHeaders();return;
 }
 if(path.startsWith('init/')&&/^[a-z0-9-]+$/.test(path.slice(5))){witness?.abort();id=path.slice(5);frames=[];provider=null;chunks=0;witness=new AbortController();side(witness.signal).catch(e=>{if(e.name!=='AbortError')console.log(e.name)});return json({id})}
 if(path==='done'){witness?.abort();return json({done:true})}
 if(path==='end'&&provider&&!provider.writableEnded){send('',true);provider.end('data: [DONE]\n\n');return json({chunks})}
 if(path.startsWith('emit/')&&provider&&!provider.writableEnded){const n=Number(path.slice(5));if(n>0&&n<=8&&chunks+n<=384){for(let i=0;i<n;i++)send(`J10-${String(++chunks).padStart(6,'0')}-`.padEnd(49152,'A'));return json({chunks})}}
 if(path==='info')return json({id,chunks,active:!!provider&&!provider.writableEnded,rows:rows(),frames});
 res.writeHead(400);res.end();
}).listen(8087,'127.0.0.1',()=>console.log('ready'));
