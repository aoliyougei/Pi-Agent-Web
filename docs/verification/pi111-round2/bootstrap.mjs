// Disposable /tmp/joint only. Adapt generated R1 copies, not installed code.
import './setup.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createSlowRelay } from './slow-relay.mjs';
let s = readFileSync('run.mjs','utf8');
function change(from,to) { assert.ok(s.includes(from),from); s=s.replace(from,()=>to); }
change("env: { ...process.env, PI_AGENT_RPC_TOKEN_FILE", "env: { ...process.env, ...(existsSync('/tmp/observe-on') ? {NODE_OPTIONS:'--import=/tmp/joint/observe.mjs'} : {}), PI_AGENT_RPC_TOKEN_FILE");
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
writeFileSync('run.mjs',s);
assert.ok(!existsSync('/tmp/observe-on'));
globalThis.trace=[];
const relay=createSlowRelay(8080);
relay.prependListener('request',req=>{
  if (!req.url.startsWith('/internal/v1/')) return;
  const url=new URL(req.url,'http://localhost');
  const row={at:Date.now(),method:req.method,url:url.pathname,cursor:req.headers['last-event-id']};
  if(url.searchParams.has('cwd'))row.url+='?cwd='+encodeURIComponent(url.searchParams.get('cwd'));
  globalThis.trace.push(row);
  if(req.method==='POST' && /^\/internal\/v1\/api\/agent\/[\w.-]+$/.test(url.pathname)){
    let prefix='';req.on('data',c=>{if(prefix.length<2048)prefix+=c.toString().slice(0,2048)});
    req.on('end',()=>{row.type=/"type":"([a-z_]+)"/.exec(prefix)?.[1]});
  }
});
relay.listen(8092,'127.0.0.1');
await import('./run.mjs');
