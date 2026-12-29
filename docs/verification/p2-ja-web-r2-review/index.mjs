// Docker: node index.mjs ../p2-ja-web-r2 > evidence/cases.jsonl
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const read=f=>fs.readFileSync(f,'utf8').trim();
const rows=f=>read(f).split('\n').map(JSON.parse);
const sha=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const old=rows(process.argv[2]+'/evidence/cases.jsonl').filter(x=>x.candidatePair==='D'&&x.result==='PASS');
const cuts=rows('evidence/proof/cuts'),relay=rows('evidence/proof/relay.jsonl');
const containers=['e13409782b6cca171f5724506a63a996e3f03f2c144f68b1c742311c95239c45','ae22a16462cc159599d45652877e327ba00c1614f2a7d403195fd40f5bf15303','34e48349746eca0a8b4062951852cdedb789b40db0ab29df9bb8dca7308dbf99'];
assert.equal(cuts.length,102);assert.equal(relay.length,2680);assert.equal(cuts[0].seen,1);assert.equal(cuts[0].counts['resolve.js:refreshStoredOAuthCredential'],1);
const records=[];let sequence=1,previous=0;
for(const [run,n] of Object.entries({control:4,dialogs:28,display:13,again:3})){
 const path='evidence/audit/'+run,data=rows(path),runner='evidence/audit/'+(run==='again'?'again':'observed')+'.mjs';
 assert.equal(read(path+'.exit'),run==='display'?'1':'0');
 let start=0,count=0;
 for(const [i,x] of data.entries()){
  if(x.probe){assert.deepEqual(x.probe,cuts[sequence++]);assert.equal(x.probe.seen,0)}
  if(!x.startedAt||!x.key)continue;
  const block=data.slice(start,i),markers=block.filter(x=>x.probe);const key=x.key;
  assert.equal(markers[0].tag,'baseline:'+key);assert.deepEqual(markers[0].probe.counts,{});assert.equal(markers.at(-1).tag,'end:'+key);
  assert.ok(markers[0].probe.at<=Date.parse(x.startedAt)&&markers.at(-1).probe.at<=Date.parse(x.at));
  const sum=k=>markers.reduce((v,m)=>v+(m.probe.counts[k]??0),0);
  const runtimeCount=sum('session-runtime.js:SessionRuntime'),sdkCreate=sum('sdk.js:createAgentSession'),providerCallCount=sum('phase2-acceptance-extension.ts:streamSimple');
  const authResolve=sum('resolve.js:resolveProviderAuth'),oauthRefreshCount=sum('resolve.js:refreshStoredOAuthCredential');
  const stats=sum('session-stats.js:computeSessionStats');
  assert.equal(sdkCreate,runtimeCount);assert.equal(oauthRefreshCount,0);assert.equal(providerCallCount,x.providerCallCount);
  for(const layer of ['model-runtime.js','provider-composer.js'])assert.equal(sum(layer+':streamSimple'),providerCallCount);
  assert.equal(authResolve,providerCallCount);
  const failed=run==='display'&&key==='pagination';assert.equal(x.result,failed?'FAIL':'PASS');
  if(failed)assert.ok(block.some(r=>r.error==='TimeoutError'));
  const [lo,hi]=x.range;assert.ok(lo>=previous&&hi<=relay.length);previous=hi;
  const requests=relay.slice(lo,hi),responses=requests.filter(r=>r.cmd==='extension_ui_response');
  assert.equal(requests.filter(r=>r.full).length,x.full);assert.equal(responses.filter(r=>r.status===200).length,x.approvalCount);
  const passive=['passive','I','costs','pressure','pages'].includes(key);
  assert.equal(runtimeCount,failed||passive?0:['pagination','spa','notify'].includes(key)?2:1,key);
  if(passive||['unavailable','pagination'].includes(key))assert.equal(providerCallCount,0);
  if(['fullLive','fullEnded','checkLive','checkEnded'].includes(key)){
   const w=block.find(r=>r.phase);const t=w.ev.find(e=>e.event==='connected').t;
   assert.ok(w.events.find(e=>e[0]===w.phase)[1]<t&&t<=w.events.find(e=>e[0]==='release')[1]);
   assert.equal(x.full,1);assert.equal(x.accepted,1);assert.equal(w.hist.filter(h=>h.v!=='none').length,+w.live);assert.equal(w.posts.filter(p=>p.type==='extension_ui_response').length,+w.live);
  }
  if(key==='race')assert.deepEqual(responses.map(r=>r.status).sort(),[200,404]);
  if(key==='same')assert.equal(x.sessionStart,2);
  if(key==='pages'||key==='pressure'){assert.equal(stats,2);assert.equal(sum('session-stats.js:addUsage'),20002);assert.equal(requests.filter(r=>r.kind==='sessions'&&r.sid==='groups'&&!r.suffix).length,2)}
  if(key==='pages'){const g=block.find(r=>r.unique);assert.equal(g.unique,10001);assert.ok(g.calls.every(r=>r.path==='context'));console.error('G context during traversal',g.calls.length)}
  if(key==='delta'){
   const stream=markers.find(m=>m.tag==='stream').probe;const ev=block.find(r=>r.deltaCount).events;
   const deltas=ev.filter(e=>e.delta==='text_delta');assert.equal(new Set(deltas.map(e=>e.id)).size,120);
   const done=ev.find(e=>e.event==='prompt_done');assert.ok(deltas.at(-1).t<=done.t);
   const detail=requests.filter(r=>r.kind==='sessions'&&r.sid===block.find(r=>r.deltaCount).id&&!r.suffix&&r.at>markers.find(m=>m.tag==='seed').probe.at&&r.at<stream.at);
   assert.equal(detail.length,3);assert.ok(detail.every(r=>r.at>done.t));assert.equal(stream.counts['session-stats.js:computeSessionStats'],3);
  }
  const source=run==='again'&&key==='late'?'D/reverse:late':old.find(o=>o.caseId.endsWith(':'+key))?.caseId??null;
  const events=block.flatMap(r=>r.ev??r.events??[]).filter(e=>typeof e==='string'||e.event);
  const record={caseId:`D/${run}:${key}`,source,candidatePair:'D',imageIdentity:old[0].imageIdentity,containerIdentity:containers,startedAt:x.startedAt,finishedAt:x.at,fixtureIdentity:sha(runner),preconditions:'README.md + evidence/proof/boot + manifest.sha256',steps:runner+'#'+key,expected:'Original assertions + index.mjs',actual:{sessions:x.sessions,range:x.range,full:x.full,accepted:x.accepted,stats,cuts:markers.map(m=>m.probe.sequence),context:requests.filter(r=>r.suffix==='context').length},httpStatus:x.httpStatus,eventSequence:events.length?events:null,runtimeCount,sdkCreate,sessionStart:x.sessionStart,providerCallCount,authResolve,oauthRefreshCount,approvalCount:x.approvalCount,approvalStatuses:responses.map(r=>r.status),result:x.result,evidencePaths:[path+':'+(start+1)+'-'+(i+1),'evidence/proof/cuts','evidence/proof/relay.jsonl',runner]};
  records.push(record);console.log(JSON.stringify(record));start=i+1;count++;
 }
 assert.equal(count,n);
}
assert.equal(sequence,cuts.length);assert.equal(previous,relay.length);
for(const r of old)assert.ok(records.some(x=>x.source===r.caseId&&x.result==='PASS'),r.caseId);
const totals={};for(const k of ['runtimeCount','sdkCreate','sessionStart','providerCallCount','authResolve','oauthRefreshCount','approvalCount'])totals[k]=records.reduce((v,r)=>v+r[k],0);
const audit=read('evidence/proof/extension-counts').split('\n');
for(const [k,v] of Object.entries({start:totals.sessionStart,streamSimple:totals.providerCallCount,accepted:records.reduce((v,r)=>v+r.actual.accepted,0)}))assert.equal(audit.filter(x=>x===k).length,v);
console.error(JSON.stringify({attempts:records.length,pass:records.filter(r=>r.result==='PASS').length,originalD:old.length,totals}));
