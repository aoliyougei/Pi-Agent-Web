import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';
const home = mkdtempSync(`${tmpdir()}/p2-`);
const agent = `${home}/agent`;
process.env.HOME = home;
process.env.PI_CODING_AGENT_DIR = agent;
mkdirSync(`${agent}/extensions`, {recursive:true});
for (const name of ['phase2-acceptance-extension','p2-display','p2-timing']) cpSync(new URL(`./fixtures/${name}.ts`,import.meta.url),`${agent}/extensions/${name}.ts`);
const rates = {input:1, output:2, cacheRead:0, cacheWrite:3};
const cost = {...rates, imageOutput:4, tiers:[{...rates,input:5,inputTokensAbove:100}]};
writeFileSync(`${agent}/models.json`, JSON.stringify({providers:{phase2:{modelOverrides:{echo:{maxTokens:300,cost}}}}}));
const dist='/usr/local/lib/node_modules/@aoliyougei/pi-web-agent-server/dist';
const {createAgentServer}=await import(`${dist}/server.js`);
const {createAgentRouteAdapter}=await import(`${dist}/runtime/agent-adapter.js`);
const {getRpcSession}=await import(`${dist}/runtime/session-runtime.js`);
const token=randomUUID();
const server=createAgentServer({token, version:{protocolVersion:1}, agent:createAgentRouteAdapter()});
let id;
async function request(path,body){
  const response=await fetch(`http://127.0.0.1:${server.address().port}/internal/v1/api/${path}`,{headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
  assert.equal(response.status,200);
  return response.json();
}
try {
  await server.listen('127.0.0.1',0);
  await request('cwd/validate',{cwd:home});
  const {modelList}=await request(`models?cwd=${encodeURIComponent(home)}`);
  const meta=modelList.find(m=>m.provider==='phase2' && m.id==='echo')?.metadata;
  assert.equal(meta?.maxTokens,300);
  assert.deepEqual(meta.pricing,{currency:'USD',unitTokens:1000000,...cost});
  assert.ok(modelList.some(m=>m.provider==='p2-router' && m.id==='echo'));
  console.log('PASS effective override, price tiers and same ID');
  id=(await request('agent/new',{type:'ensure_session',cwd:home,provider:'p2-router',modelId:'echo'})).sessionId;
  const command=(type,message)=>request(`agent/${id}`,{type,message});
  const state=async()=> (await request(`sessions/${id}/state`)).state;
  const selected=(await state()).modelAvailability;
  assert.equal(selected.provider,'p2-router');
  assert.equal(selected.status,'configured');
  await command('prompt','fixture');
  for(let i=0;i<200 && (await state()).isPromptRunning;i++) await wait(20);
  const detail=await request(`sessions/${id}`);
  assert.equal(detail.modelAvailability.provider,'p2-router');
  assert.equal(detail.stats.usageBreakdown.byModel[0].provider,'phase2');
  console.log('PASS virtual selection vs physical usage');
  await command('prompt','/p2-usage');
  const b=(await command('get_session_stats')).data.usageBreakdown;
  assert.deepEqual(b.byPurpose.map(x=>x.purpose).sort(),['cache_warm','conversation','unknown']);
  const respond=async (requestId,body)=>(await fetch('http://127.0.0.1:'+server.address().port+'/internal/v1/api/agent/'+id+'/extension-ui/'+requestId+'/response',{method:'POST',body:JSON.stringify(body),headers:{authorization:'Bearer '+token,'content-type':'application/json'}})).status;
  const cwd='/tmp/mixed'; await request('cwd/validate',{cwd});
  const e=JSON.parse((await import('node:fs')).readFileSync(cwd+'/expected.json'));
  for(const tail of [1,50]){const {stats}=await request('sessions/p2-mixed?tail='+tail+'&cwd='+encodeURIComponent(cwd));const groups=stats.usageBreakdown;assert.deepEqual(stats.tokens,e.tokens);assert.equal(stats.cost,e.cost);assert.equal(stats.costSource,e.costSource);assert.deepEqual(groups.costCoverage,e.coverage);
  for(const [rows,expected] of [[groups.byModel,e.models],[groups.byPurpose,e.purposes]]) assert.deepEqual(Object.fromEntries(rows.map(x=>[x.purpose??x.provider??'unattributed',[x.usageCount,x.totalTokens,x.cost??null,x.missingCostCount]])),expected);
  console.log('mixed',tail,stats.tokens.total,stats.cost,groups.costCoverage);}
  const {calculateCost}=await import('/usr/local/lib/node_modules/@earendil-works/pi-ai/dist/models.js');
  for(const n of [99,100,101]){const u={input:n-2,cacheRead:1,cacheWrite:1,output:0,cost:{}};calculateCost({cost},u);assert.ok(Math.abs(u.cost.input-(n-2)*(n>100?5:1)/1e6)<1e-12);console.log('tier',n,u.cost.input);}
  for(const mode of ['abort','expire','overlap']){
    const done=command('prompt','/p2-'+mode);let first;
    for(let i=0;i<100&&!first;i++){first=(await state()).pendingExtensionUi[0];if(!first)await wait(25);}
    assert.equal(first.method,'confirm');assert.equal(await respond(first.id,{value:'fixture'}),400);await wait(4200);assert.equal(await respond(first.id,{confirmed:true}),404);console.log(mode,'wrong=400 stale=404');const after=(await state()).pendingExtensionUi;
    if(mode==='overlap'){assert.equal(after.length,1);assert.notEqual(first.id,after[0].id);assert.equal(after[0].method,'input');await request('agent/'+id+'/extension-ui/'+after[0].id+'/response',{cancelled:true});}else assert.equal(after.length,0);
    await done;console.log('OK',mode);
  }
  const pending=command('prompt','/p2-parallel');
  let list;
  for(let i=0;i<200;i++){list=(await state()).pendingExtensionUi;if(list.length===3) break;await wait(20);}
  assert.deepEqual(list.map(x=>x.blockedKind).sort(),['auth','permission','question']);
  assert.equal(new Set(list.map(x=>x.id)).size,3);
  for(const item of list){
    const full=(await request(`sessions/${id}/state?pendingExtensionUi=full`)).state.pendingExtensionUi;
    assert.equal(full.find(x=>x.id===item.id).expiresAt,item.expiresAt);
    const statuses=await Promise.all([respond(item.id,{cancelled:true}),respond(item.id,{cancelled:true})]);assert.deepEqual(statuses.sort(),[200,404]);console.log(item.method,'parallel terminal=200,404');
    assert.equal((await state()).pendingExtensionUi.length,full.length-1);
  }
  await pending;
  console.log('PASS independent usage and parallel classified requests 3 -> 0');
} finally {
  if(id) await getRpcSession(id)?.shutdown();
  await server.close();
  rmSync(home,{recursive:true,force:true});
}
