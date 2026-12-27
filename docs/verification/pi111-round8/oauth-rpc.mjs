// Disposable network-none RPC container only. Run in /tmp with empty HOME=/tmp/oh.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import fs from 'node:fs';
import {createServer} from 'node:http';
import {setTimeout as delay} from 'node:timers/promises';
import {createSlowRelay} from './slow-relay.mjs';
import {SessionManager,ModelRuntime} from '/usr/local/lib/node_modules/@earendil-works/pi-coding-agent/dist/index.js';
const home=process.env.HOME,agent=process.env.PI_CODING_AGENT_DIR;
assert.equal(home,'/tmp/oh');assert.equal(agent,home+'/agent');fs.mkdirSync(agent);
const random=()=>randomBytes(32).toString('hex'), token=random(), ultra='google-ai-ultra', modelId='gemini-helium';
const keyFile=agent+'/auth.json', modelsFile=agent+'/models.json';
const write=(file,value)=>fs.writeFileSync(file,JSON.stringify(value),{mode:0o600});
fs.writeFileSync(home+'/token',token,{mode:0o400,flag:'wx'});
const onceServer=createServer((req,res)=>{onceServer.close();res.end(token)}).listen(8086,'127.0.0.1');
const trace=[];const relay=createSlowRelay(8080);
relay.prependListener('request',req=>{const path=req.url.split('?')[0];const row={at:Date.now(),method:req.method,path};trace.push(row);if(req.method==='POST'&&path.includes('/api/agent/')){let s='';req.on('data',c=>s+=c);req.on('end',()=>{row.type=JSON.parse(s).type})}});relay.listen(8092,'127.0.0.1');
let child,sid,file,baseline,grant,calls=0,other=0;
const provider=createServer((req,res)=>{
  req.resume();if(req.method!=='POST'||req.url!=='/v1/chat/completions'){other++;res.writeHead(404);return res.end()}
  calls++;res.writeHead(200,{'content-type':'text/event-stream'});
  for(const delta of [{role:'assistant',content:calls===1?'fixture-confirmed':'unexpected'},{}])res.write('data: '+JSON.stringify({id:'o8',object:'chat.completion.chunk',choices:[{index:0,delta,finish_reason:delta.role?null:'stop'}]})+'\n\n');
  res.end('data: [DONE]\n\n');
}).listen(8083,'127.0.0.1');
const config={providers:{local:{api:'openai-completions',apiKey:random(),baseUrl:'http://127.0.0.1:8083/v1',models:[{id:'echo',name:'Local control',contextWindow:8192,maxTokens:512}]}}};
write(modelsFile,config);write(agent+'/settings.json',{defaultProvider:'local',defaultModel:'echo',compaction:{enabled:false}});
const url='http://127.0.0.1:8080/internal/v1';
const request=(path,body)=>fetch(url+path,{headers:{authorization:'Bearer '+token,'content-type':'application/json'},method:body?'POST':'GET',body:body&&JSON.stringify(body),signal:AbortSignal.timeout(10000)});
async function get(path,body){const r=await request(path,body);assert.equal(r.status,200,path);return r.json()}
const cmd=(type,params={})=>get('/api/agent/'+sid,{type,...params});
async function start(){child=spawn('pi-agent-rpc',[],{cwd:home,stdio:'ignore'});for(let i=0;i<150;i++){if(await get('/version').catch(()=>false))break;await delay(100)}const v=await get('/version');assert.equal(v.serverVersion,'0.5.0');assert.equal(v.piVersion,'1.11.0');assert.equal(v.piRevision,'968e93846beaa5c881d32ed95dd8b7be072e323f');trace.length=0;console.log(JSON.stringify({at:new Date(),pid:child.pid,version:v}))}
async function stop(){const done=once(child,'exit');child.kill('SIGTERM');assert.deepEqual(await done,[0,null])}
await start();
const runtime=await ModelRuntime.create();assert.ok(runtime.getProvider('google-vertex'));assert.ok(runtime.getProvider('google').auth.apiKey);assert(!runtime.getProvider(ultra));
const p=await get('/api/auth/providers');assert.equal(p.oauthProviders.length,9);assert(!p.oauthProviders.some(x=>x.id===ultra));assert(p.apiKeyProviders.some(x=>x.id==='google'));
const login=await request('/api/auth/login/'+ultra);assert.equal(login.status,200);assert.match(login.headers.get('content-type'),/text\/event-stream/);const events=await login.text();assert.match(events,/Unknown provider/);assert.doesNotMatch(events,/https?:\/\//);
console.log('direct login 200 SSE Unknown provider, no URL; Google key and Vertex registered; OAuth',p.oauthProviders.map(x=>x.id).join(','));
sid=(await get('/api/agent/new',{type:'ensure_session',cwd:home,provider:'local',modelId:'echo'})).sessionId;
await cmd('prompt',{message:'o8-seed'});for(let i=0;i<200&&(await cmd('get_state')).data.isPromptRunning;i++)await delay(50);
file=(await cmd('get_state')).data.sessionFile;assert.equal(calls,1);await stop();
console.log('positive control',sid,{calls,other});calls=0;
SessionManager.open(file).appendModelChange(ultra,modelId);baseline=fs.readFileSync(file);
write(keyFile,{[ultra]:{type:'oauth',access:random(),refresh:random(),expires:Date.now()+3600000}});grant=fs.readFileSync(keyFile);
await start();
const summary=()=>({sid,home,pid:child.pid,calls,other,unchanged:fs.readFileSync(file).equals(baseline),authUnchanged:fs.readFileSync(fs.existsSync(home+'/held')?home+'/held':keyFile).equals(grant),setModel:trace.filter(x=>x.type==='set_model').length,trace});
createServer(async(req,res)=>{try{
  const mode=req.url.slice(1);assert(['snapshot','empty','available','restart','extension','compatible','stop'].includes(mode));
  if(mode!=='snapshot'){
    await stop();
    if(mode==='stop'){res.end(JSON.stringify(summary()));return process.exitCode=0}
    if(mode==='empty'||mode==='available')write(modelsFile,mode==='empty'?{}:config);
    if(mode==='extension'){
      SessionManager.open(file).appendModelChange(ultra,modelId);baseline=fs.readFileSync(file);fs.mkdirSync(agent+'/extensions');
      fs.writeFileSync(agent+'/extensions/approved.ts',fs.readFileSync('phase2.ts.txt','utf8').replace('registerProvider("phase2"',`registerProvider("${ultra}"`).replace('id: "echo"',`id: "${modelId}"`));
    }
    if(mode==='compatible')fs.renameSync(keyFile,home+'/held');
    await start();
  }
  res.end(JSON.stringify(summary()));
}catch(e){console.error(e.name,e.code);res.writeHead(500);res.end('{}')}}).listen(8081,'127.0.0.1');
console.log('READY');
