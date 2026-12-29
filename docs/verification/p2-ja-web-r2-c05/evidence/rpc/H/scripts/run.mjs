// Run only in the pinned disposable RPC container; no production data or external models.
import assert from 'node:assert/strict';import {existsSync} from 'node:fs';
import { mkdir, mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
const root = await mkdtemp('/tmp/pi111-joint-');
process.env.HOME = root;
process.env.PI_CODING_AGENT_DIR = `${root}/agent`;
await mkdir(`${root}/agent/extensions`, { recursive: true });
await writeFile(`${root}/agent/extensions/phase2.ts`, await readFile('/tmp/joint/phase2.ts'));
await writeFile(`${root}/agent/extensions/tools.ts`, `export default function(pi) {
for (const [name, defaultActive] of [['removed_tool',true],['new_tool',true],['inactive_tool',false]]) pi.registerTool({name,label:name,description:name,parameters:{type:'object',properties:{}},defaultActive,execute:async()=>({content:[{type:'text',text:'ok'}],details:{}})});
}`);
await writeFile(`${root}/agent/settings.json`, JSON.stringify({ sessionDir: '.pi/sessions', defaultProvider: 'joint', defaultModel: 'echo', compaction: { keepRecentTokens: 1, reserveTokens: 256 } }));
// HTTP provider is also available in Chat only, where extensions intentionally do not load.
await writeFile(`${root}/agent/models.json`, JSON.stringify({ providers: { joint: { baseUrl: 'http://127.0.0.1:8083/v1', api: 'openai-completions', apiKey: 'fixture-not-a-secret', models: [{ id: 'echo', name: 'Joint HTTP Echo', reasoning: false, input: ['text'], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 8192, maxTokens: 512 }] } } }));
const agent=process.env.PI_CODING_AGENT_DIR;
const cfg=JSON.parse(await readFile(agent+'/models.json'));
const http=cfg.providers.joint;
http.apiKey='JOINT_LOCAL_KEY'; process.env.JOINT_LOCAL_KEY=randomBytes(24).toString('hex');
cfg.providers.openrouter={...http,models:[{...http.models[0],id:'local-account',name:'Local billing',cost:{input:1000,output:2000,cacheRead:0,cacheWrite:0}}]};
await writeFile(agent+'/models.json', JSON.stringify(cfg));
const received=[];
let failNext=false, childGate=false; let gated = false, modelRequests = 0;
const pendingModelResponses = [];
createServer(async (req, res) => {
  const chunks = []; for await (const chunk of req) chunks.push(chunk);
  const body = JSON.parse(Buffer.concat(chunks).toString()); modelRequests++;
  const last = body.messages?.at(-1)?.content;
  const text = typeof last === 'string' ? last : last?.find(part => part.type === 'text')?.text ?? 'summary';
  if(failNext){failNext=false;res.writeHead(400,{'content-type':'application/json'});res.end(JSON.stringify({error:{message:'fixture provider failure'}}));return}
  const finish = () => {
    const test = text.trim();
    const calls = {delegate:['Agent', JSON.stringify({prompt:'r2-child-task',description:'r2 child',model:'joint/echo',run_in_background:false})],badjson:['meter','{"arg":"<script>bad</script>"'],badschema:['meter','{"arg":"not-integer"}'],validmeter:['meter','{"arg":2}'],
      readat:['read',JSON.stringify({path:'@types/a.ts'})],readspace:['read',JSON.stringify({path:'会議　メモ.md'})],readnormal:['read',JSON.stringify({path:'会議 メモ.md'})],readplain:['read',JSON.stringify({path:'types/a.ts'})]};
    const call = body.messages.at(-1).role==='user' && calls[test];
    const parts={upstream_inference_prompt_cost:0.6,upstream_inference_completions_cost:0.3};
    const billing={bill:{cost:0.125,is_byok:false},zero:{cost:0,is_byok:false},negative:{cost:-1,is_byok:false},badnum:{cost:'abc',is_byok:false},
      byok:{cost:0.1,is_byok:true,cost_details:{...parts,upstream_inference_cost:0.7}},
      nulltotal:{cost:0.1,is_byok:true,cost_details:{...parts,upstream_inference_cost:null}},
      omitted:{cost:0.1,is_byok:true,cost_details:parts},incomplete:{cost:0.1,is_byok:true,cost_details:{upstream_inference_cost:null,upstream_inference_prompt_cost:0.6}}};
    const accounting = billing[test] ?? {};
    received.push({model:body.model,scenario:call || billing[test] ? test : 'other',accounting});
    const choice = { index: 0, delta: { role: 'assistant', content: `echo:${text}` }, finish_reason: null };
    if(call) choice.delta={role:'assistant',tool_calls:[{index:0,id:'tc-'+test,type:'function',function:{name:call[0],arguments:call[1].slice(0,3)}}]};
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write(`data: ${JSON.stringify({ id: 'joint', object: 'chat.completion.chunk', created: 1, model: 'echo', choices: [choice] })}\n\n`);
    if(call) res.write('data: '+JSON.stringify({id:'joint',object:'chat.completion.chunk',choices:[{index:0,delta:{tool_calls:[{index:0,function:{arguments:call[1].slice(3)}}]},finish_reason:null}]})+'\n\n');
    res.end(`data: ${JSON.stringify({ id: 'joint', object: 'chat.completion.chunk', choices: [{ index: 0, delta: {}, finish_reason: call?'tool_calls':'stop' }], usage: { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12,...accounting } })}\n\ndata: [DONE]\n\n`);
  };
  if (gated || (childGate && text.includes('r2-child-task'))) pendingModelResponses.push(finish); else finish();
}).listen(8083, '127.0.0.1');
const token = randomBytes(32).toString('hex');
await writeFile(`${root}/token`, token, { mode: 0o400 });
const { SessionManager } = await import('/usr/local/lib/node_modules/@earendil-works/pi-coding-agent/dist/index.js');
const { appendSessionToolSelection } = await import('/usr/local/lib/node_modules/@aoliyougei/pi-web-agent-server/dist/dependencies/session-tool-selection.js');
const cwd = `${root}/project`; await mkdir(cwd, { recursive: true });
const b=root+'/B';await mkdir(b);await mkdir(cwd+'/@types');await mkdir(cwd+'/types');
for(const [file,text] of Object.entries({'@types/a.ts':'AT_MARKER','types/a.ts':'PLAIN_MARKER','会議　メモ.md':'WIDE_MARKER','会議 メモ.md':'ASCII_MARKER'}))await writeFile(cwd+'/'+file,text);
await writeFile(agent+'/extensions/meter.ts',`import {appendFileSync} from 'node:fs';export default function(pi){pi.registerTool({name:'meter',label:'meter',description:'count execution',parameters:{type:'object',properties:{arg:{type:'integer'}},required:['arg']},defaultActive:true,execute:async()=>{appendFileSync('${root}/count','x');return {content:[{type:'text',text:'meter ok'}],details:{}}}})}`);
await writeFile(root+'/count','');
const fixtures = {};
const usage = { input: 10, output: 2, cacheRead: 3, cacheWrite: 1, totalTokens: 16, cost: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 0.125 } };
for (const [name, selection] of [['default', undefined], ['explicit', ['read']], ['none', []], ['costs', undefined], ['global', undefined], ['copy',['read']], ['cancel',['read']], ['usage',[]], ['duplicate',[]], ['auto',['read']]]) {
  const manager = SessionManager.create(cwd, name === 'global' ? `${root}/agent/sessions/global-fixture` : `${cwd}/.pi/sessions`);
  if (selection !== undefined) appendSessionToolSelection(manager, selection);
  manager.appendModelChange('joint', 'echo'); manager.appendThinkingLevelChange('medium');
  const refs = names => names.map(name => ({ name, description: name, parameters: { type: 'object', properties: {} } }));
  manager.appendMessage({ role: 'system', content: '', toolsAdded: refs(['read','removed_tool']), timestamp: Date.now() });
  manager.appendMessage({ role: 'system', content: '', toolsRemoved: refs(['removed_tool']), timestamp: Date.now() });
  manager.appendMessage({ role: 'user', content: `joint-${name}`, timestamp: Date.now() });
  const message = { role: 'assistant', content: [{ type: 'text', text: `seed-${name}` }], api: 'openai-completions', provider: 'joint', model: 'echo', stopReason: 'stop', timestamp: Date.now(), usage };
  if (name === 'costs') {
    for (const flag of [undefined, false, true]) manager.appendMessage({ ...message, content: [{ type: 'text', text: `cost-${String(flag)}` }], usage: { ...usage, cost: { ...usage.cost, ...(flag === undefined ? {} : { totalFromProvider: flag }) } } });
    manager.appendMessage({ ...message, stopReason: 'toolUse', content: [{ type: 'toolCall', id: 'bad-call', name: 'write', arguments: {}, argumentsError: 'Invalid JSON: {"path":' }] });
    manager.appendMessage({ role: 'toolResult', toolCallId: 'bad-call', toolName: 'write', content: [{ type: 'text', text: 'Invalid JSON: {"path":' }], isError: true, timestamp: Date.now() });
  } else manager.appendMessage({ ...message, usage: { ...usage, cost: { ...usage.cost, total: 0 } } });
  if(name==='usage') {manager.appendUsage('cache_warm','joint','echo',{...usage,cost:{...usage.cost,total:0.75,totalFromProvider:true}});}
  fixtures[name] = { id: manager.getSessionId(), file: manager.getSessionFile() };
}
await mkdir(b+'/.pi/sessions',{recursive:true});
await writeFile(b+'/.pi/sessions/b.jsonl',(await readFile(fixtures.none.file,'utf8')).replaceAll(cwd,b).replaceAll(fixtures.none.id,randomBytes(16).toString('hex')));
let child;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function start() {
  child = spawn('pi-agent-rpc', [], { env: { ...process.env, NODE_OPTIONS:'--import=/tmp/joint/watch.mjs', PI_AGENT_RPC_TOKEN_FILE: `${root}/token`, PI_AGENT_RPC_HOST: '127.0.0.1', PI_AGENT_RPC_PORT: '8080' }, stdio: ['ignore','ignore','inherit'] });
  for (let i = 0; i < 100; i++) { try { if ((await fetch('http://127.0.0.1:8080/internal/v1/version', { headers: { authorization: `Bearer ${token}` } })).ok) return; } catch {} await delay(100); }
  // The authenticated endpoint is authoritative if the health path differs.
  assert.equal((await fetch('http://127.0.0.1:8080/internal/v1/version', {headers:{authorization:`Bearer ${token}`}})).status, 200);
}
await start();
const once=createServer((req,res)=>{once.close();res.end(token)});once.listen(8086,'127.0.0.1');
const trace = globalThis.trace;
createServer(async (req,res) => {
  const url = new URL(req.url, 'http://test');
  const json = data => { res.setHeader('content-type','application/json'); res.end(JSON.stringify(data)); };
  try {
    
 const windowRows=async()=> (await readFile('/tmp/j/cuts','utf8')).trim().split('\n').map(JSON.parse);
 const cut=async()=>{const prev=(await windowRows()).length;child.kill('SIGUSR2');for(let i=0;i<400;i++){await delay(10);const w=await windowRows();if(w.length===prev+1)return {...w.at(-1),index:prev}}throw Error('no cut')};
 if(url.pathname==='/cut'&&req.method==='POST')return json(await cut());
 if(url.pathname==='/sample')return json({http:modelRequests,rows:trace.map(t=>({at:t.at,method:t.method,status:t.status,cmd:t.type,path:t.url.split('?')[0],cursor:t.cursor}))});
 if (url.pathname === '/fixture') return json({ root, cwd, b, fixtures,pid:child.pid });
    if(url.pathname==='/meter')return json({executions:(await readFile(root+'/count')).length,received});
    if(url.pathname==='/collision' && req.method==='POST'){await writeFile(root+'/agent/sessions/global-fixture/duplicate.jsonl',await readFile(fixtures.duplicate.file));return json({ok:true})}
    if(url.pathname==='/auto' && req.method==='POST'){const path=agent+'/settings.json';const settings=JSON.parse(await readFile(path)); settings.compaction={enabled:true,reserveTokens:8191,keepRecentTokens:1};await writeFile(path,JSON.stringify(settings));return json({ok:true})}
    if (url.pathname === '/trace') return json(trace);
    if(url.pathname==='/fail' && req.method==='POST'){failNext=true;return json({armed:true})}
    if(url.pathname==='/child' && req.method==='POST'){childGate=true;return json({armed:true})}
    if(url.pathname==='/release')childGate=false;
    if (url.pathname === '/gate' && req.method === 'POST') { gated = true; return json({ gated }); }
    if (url.pathname === '/gate-state') return json({ gated, waiting: pendingModelResponses.length, modelRequests });
    if (url.pathname === '/release' && req.method === 'POST') { gated = false; for (const finish of pendingModelResponses.splice(0)) finish(); return json({ gated }); }
    if (url.pathname === '/snapshot') return json({ file: fixtures[url.searchParams.get('name')].file, content: await readFile(fixtures[url.searchParams.get('name')].file, 'utf8') });
    if (url.pathname === '/restart' && req.method === 'POST') {
      await cut();await new Promise(resolve => { child.once('exit', resolve); child.kill('SIGTERM'); }); await start(); return json({ restarted: true,pid:child.pid });
    }
    const chunks = []; for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks); let data; try { data = JSON.parse(body); } catch {}
    trace.push({ at: Date.now(), url: req.url, method: req.method, type: data?.type, toolNames: data?.toolNames, cwd: data?.cwd, cursor: req.headers['last-event-id'] });
    const headers = { authorization: req.headers.authorization || '' };
    for (const key of ['content-type','accept','last-event-id','x-pi-agent-protocol']) if (req.headers[key]) headers[key] = req.headers[key];
    const abort = new AbortController(); res.on('close', () => abort.abort());
    const response = await fetch(`http://127.0.0.1:8080${req.url}`, { method: req.method, headers, signal: abort.signal, ...(body.length ? { body } : {}) });
    const outgoing = new Headers(response.headers); for (const key of ['transfer-encoding','connection','content-length','content-encoding']) outgoing.delete(key);
    res.writeHead(response.status, Object.fromEntries(outgoing));
    for await (const chunk of response.body ?? []) res.write(chunk); res.end();
  } catch { if (!res.headersSent) res.writeHead(502); res.end(); }
}).listen(8081, '127.0.0.1', () => console.log('READY pi140 joint relay; no credentials logged'));
