import fs from 'node:fs';import {createServer} from 'node:http';import {randomBytes} from 'node:crypto';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {networkInterfaces} from 'node:os';import {createSlowRelay} from './slow-relay.mjs';
assert.ok(Object.values(networkInterfaces()).flat().every(i=>i.internal));process.umask(0o077);
const home='/tmp/j/home',agent='/tmp/j/agent';assert.equal(process.env.PI_CODING_AGENT_DIR,agent);
for(const path of [agent+'/extensions',home+'/project'])fs.mkdirSync(path,{recursive:true});
for(const file of ['p2-display','phase2-acceptance-extension','p2-timing','audit','zero'])fs.copyFileSync(file==='phase2-acceptance-extension'?'burst.txt':`${file}.ts.txt`,`${agent}/extensions/${file}.ts`);
const rates={input:1,output:2,cacheRead:0,cacheWrite:3};const cost={...rates,imageOutput:4,tiers:[{...rates,input:5,inputTokensAbove:100}]};
fs.writeFileSync(agent+'/models.json',JSON.stringify({providers:{phase2:{modelOverrides:{echo:{maxTokens:300,cost}}}}}));
const key=randomBytes(32).toString('hex');fs.writeFileSync('/tmp/j/key',key,{flag:'wx',mode:0o400});
const once=createServer((req,res)=>{if(req.method!=='POST'||req.url!=='/init')return res.writeHead(403).end();once.close();res.end(key)});once.listen(8086,'127.0.0.1');setTimeout(()=>once.close(),600000).unref();
const relay=createSlowRelay(8080),rows=[];relay.prependListener('request',(req,res)=>{
 if(!req.url.startsWith('/internal/v1/api/'))return;
 const url=new URL(req.url,'http://localhost'),parts=url.pathname.split('/');const row={at:Date.now(),method:req.method,kind:parts[4],sid:parts[5],suffix:parts[6],full:url.searchParams.get('pendingExtensionUi')==='full',cursor:req.headers['last-event-id']};rows.push(row);
 if(req.method==='POST'&&row.kind==='agent'){let text='';req.on('data',c=>{if(text.length<4096)text+=c});req.on('end',()=>{try{const d=JSON.parse(text);row.cmd=d.type;if(d.type==='extension_ui_response')row.id=d.id;}catch{}text='';})}
 res.on('close',()=>{row.status=res.statusCode;row.end=Date.now()});
});relay.listen(8092,'127.0.0.1');
createServer((req,res)=>{if(req.url!=='/counts')return res.writeHead(404).end();res.setHeader('Content-Type','application/json');res.end(JSON.stringify({rows,audit:fs.existsSync('/tmp/j/audit')?fs.readFileSync('/tmp/j/audit','utf8').trim().split('\n'):[]}));}).listen(8085,'127.0.0.1');
const server=spawn('pi-agent-rpc',[],{stdio:'ignore',cwd:home,env:{...process.env,NODE_OPTIONS:'--import=/tmp/observe.mjs'}});server.on('exit',code=>process.exit(code||1));

// Signal and consume exactly one new record per boundary. No control in the product.
const cuts=()=>fs.readFileSync('/tmp/j/cuts','utf8').trim().split('\n').map(JSON.parse);
createServer(async(req,res)=>{
 if(req.method!=='POST'||req.url!=='/cut')return res.writeHead(404).end();
 const n=cuts().length;server.kill('SIGUSR2');
 for(let i=0;i<500;i++){await new Promise(r=>setTimeout(r,10));const rows=cuts();if(rows.length===n+1)return res.end(JSON.stringify(rows[n]));}
 res.writeHead(504).end();
}).listen(8089,'127.0.0.1');