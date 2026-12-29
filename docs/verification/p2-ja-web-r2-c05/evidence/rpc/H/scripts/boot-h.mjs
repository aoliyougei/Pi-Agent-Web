// Disposable /tmp/joint only. Adapt generated R1 copies, not installed code.
import './setup2.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createSlowRelay } from './slow-relay.mjs';
let s = readFileSync('run.mjs','utf8');
function change(from,to) { assert.ok(s.includes(from),from); s=s.replace(from,()=>to); }
change("env: { ...process.env, PI_AGENT_RPC_TOKEN_FILE", "env: { ...process.env, NODE_OPTIONS:'--import=/tmp/joint/watch.mjs', PI_AGENT_RPC_TOKEN_FILE");
change('const trace = [];','const trace = globalThis.trace;');
change('const finish = () => {',`if(failNext){failNext=false;res.writeHead(400,{'content-type':'application/json'});res.end(JSON.stringify({error:{message:'fixture provider failure'}}));return}
  const finish = () => {`);
change('let gated = false','let failNext=false, childGate=false; let gated = false');
change('if (gated) pendingModelResponses.push(finish);',"if (gated || (childGate && text.includes('r2-child-task'))) pendingModelResponses.push(finish);");
change('const calls = {',`const calls = {delegate:['Agent', JSON.stringify({prompt:'r2-child-task',description:'r2 child',model:'joint/echo',run_in_background:false})],`);
change("if (url.pathname === '/gate'",`if(url.pathname==='/fail' && req.method==='POST'){failNext=true;return json({armed:true})}
    if(url.pathname==='/child' && req.method==='POST'){childGate=true;return json({armed:true})}
    if(url.pathname==='/release')childGate=false;
    if (url.pathname === '/gate'`);
change("import assert from 'node:assert/strict';", "import assert from 'node:assert/strict';import {existsSync} from 'node:fs';");
change("if (url.pathname === '/fixture')","\n const windowRows=async()=> (await readFile('/tmp/j/cuts','utf8')).trim().split('\\n').map(JSON.parse);\n const cut=async()=>{const prev=(await windowRows()).length;child.kill('SIGUSR2');for(let i=0;i<400;i++){await delay(10);const w=await windowRows();if(w.length===prev+1)return {...w.at(-1),index:prev}}throw Error('no cut')};\n if(url.pathname==='/cut'&&req.method==='POST')return json(await cut());\n if(url.pathname==='/sample')return json({http:modelRequests,rows:trace.map(t=>({at:t.at,method:t.method,status:t.status,cmd:t.type,path:t.url.split('?')[0],cursor:t.cursor}))});\n "+"if (url.pathname === '/fixture')");
change("await new Promise(resolve => { child.once", "await cut();await new Promise(resolve => { child.once");
writeFileSync('run.mjs',s);
assert.ok(!existsSync('/tmp/observe-on'));
globalThis.trace=[];
const relay=createSlowRelay(8080);
relay.prependListener('request',(req,res)=>{
  if (!req.url.startsWith('/internal/v1/')) return;
  const url=new URL(req.url,'http://localhost');
  const row={at:Date.now(),method:req.method,url:url.pathname,cursor:req.headers['last-event-id']};
  if(url.searchParams.has('cwd'))row.url+='?cwd='+encodeURIComponent(url.searchParams.get('cwd'));
  globalThis.trace.push(row);res.once('close',()=>{row.status=res.statusCode;row.finished=Date.now()});
  if(req.method==='POST' && /^\/internal\/v1\/api\/agent\/[\w.-]+$/.test(url.pathname)){
    let prefix='';req.on('data',c=>{if(prefix.length<2048)prefix+=c.toString().slice(0,2048)});
    req.on('end',()=>{row.type=/"type":"([a-z_]+)"/.exec(prefix)?.[1]});
  }
});
relay.listen(8092,'127.0.0.1');
await import('./run.mjs');
