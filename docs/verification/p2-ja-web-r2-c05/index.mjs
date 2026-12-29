import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const read=f=>fs.readFileSync(f,'utf8').trim(),rows=f=>read(f).split('\n').map(JSON.parse);
const ids=Object.fromEntries(read('containers').split('\n').map(line=>{const [p,...a]=line.split(' ');assert.equal(a.length,3);for(const x of a)assert.match(x,/^[0-9a-f]{64}$/);return [p,a]}));
const orig=rows(process.argv[2]+'/evidence/cases.jsonl'),needed=orig.filter(x=>x.candidatePair!=='D').map(x=>x.caseId);assert.equal(needed.length,11);
const results=[];
for(const p of 'ABCDEFH'){
 const h=p==='H',file=p==='D'?'evidence/c05check/dual-cuts':`evidence/rpc/${p}/cuts`,cuts=rows(file),positive=cuts.filter(x=>x.sequence===0);
 for(const x of positive){assert.equal(x.seen,1);assert.deepEqual(x.counts,{'resolve.js:refreshStoredOAuthCredential':1})}assert.equal(positive.length,h?9:1);
 const records=[];
 for(const side of ['rpc','ui']){const dir=`evidence/${side}/${p}`;for(const name of fs.readdirSync(dir)){
 const path=dir+'/'+name;if(!fs.statSync(path).isFile()||!read(path).startsWith('{"pair"'))continue;
 const r=JSON.parse(read(path));assert.equal(r.pair,p);assert.equal(name,r.name);const script=fs.existsSync(dir+'/scripts/'+r.script)?dir+'/scripts/'+r.script:'tools/'+r.script;
 assert.equal(createHash('sha256').update(fs.readFileSync(script)).digest('hex'),r.identity,script);
 const lo=r.baseline.index??r.baseline.sequence,hi=r.end.index??r.end.sequence;
 assert.ok(lo<hi);for(const i of [lo,hi])assert.deepEqual(h?{...cuts[i],index:i}:cuts[i],i===lo?r.baseline:r.end);
 const window=cuts.slice(lo+1,hi+1).filter(x=>x.sequence!==0);assert.ok(window.length);assert.ok(window.every(x=>!x.seen));
 const count=k=>window.reduce((v,x)=>v+(x.counts[k]??0),0);
 const runtimeCount=count('session-runtime.js:SessionRuntime'),sdkCreate=count('sdk.js:createAgentSession'),sdkStream=count('model-runtime.js:streamSimple'),authResolution=count('resolve.js:resolveProviderAuth'),oauthRefresh=count('resolve.js:refreshStoredOAuthCredential');
 const providerCallCount=count((h?'openai-completions.js':'phase2-acceptance-extension.ts')+':streamSimple');assert.equal(providerCallCount,count('provider-composer.js:streamSimple'));assert.equal(oauthRefresh,0);
 const second=r.out.filter(x=>x.includes('blocks-request')).length;
 if(h)assert.equal(providerCallCount,r.providerHTTP+second,name);else assert.equal(providerCallCount,r.marks.filter(x=>x==='streamSimple').length);
 const replay=name.startsWith('ordered-');assert.equal(sdkStream,providerCallCount+Number(replay));assert.equal(authResolution,sdkStream);assert.equal(runtimeCount,sdkCreate);
 const failed=name==='dual';assert.equal(r.status,failed?1:0);assert.equal(r.signal,null);
 const log=r.out.filter(x=>x.startsWith('{')).map(JSON.parse);let approvals=r.requests.filter(x=>x.cmd==='extension_ui_response').map(x=>x.status);
 if(name.startsWith('dual')){const d=log[0];approvals=d.statuses.map(x=>x[0]);assert.deepEqual([...approvals].sort(),[200,400,400,404,404,404]);assert.equal(d.accepted,1);assert.equal(d.left,0);if(!failed)assert.ok(d.statuses.every(([s,c])=>s===200||c==='invalid_request'))}
 const source=r.script==='main.mjs'?p+'/first:'+name:null;
 if(source){assert.ok(needed.includes(source));const last=log.at(-1);assert.equal(last.result,'PASS');assert.equal(last.key,name);assert.equal(last.providerCallCount,providerCallCount);assert.equal(last.approvalCount,approvals.filter(s=>s===200).length);assert.equal(runtimeCount,1)}
 if(name==='bound')assert.deepEqual(log[0].statuses,[200,200,200,200,403,200,403]);
 if(name==='draft'){assert.equal(log[1].images,10);assert.equal(log[1].setModel,0);assert.equal(log[1].unchanged,true)}
 if(name==='identity'){assert.equal(runtimeCount,3);assert.equal(log[1].id,log[2].id);assert.notEqual(log[1].pid,log[2].pid);for(const x of log.slice(1,3)){assert.ok(x.history&&x.credentials);assert.equal(x.status,500);assert.equal(x.accepted,false)}assert.equal(log[3].hot.reason,'authentication_required')}
 if(name==='restore')assert.ok(log.some(x=>x.restored&&x.accepted===false&&x.code==='prompt_rejected'));
 if(['child','childStats'].includes(name))assert.deepEqual(log.slice(0,4).map(x=>x.total),[12,60,28,12]);
 if(['scope','scope3','draft','restore','identity','unavailable','child','childStats','locks','auth','dual','dual2'].includes(name))assert.equal(providerCallCount,0);
 if(name==='invalid')assert.deepEqual(approvals,[200]);
 if(replay){assert.equal(providerCallCount,9);assert.equal(r.requests.filter(x=>x.cmd==='abort_compaction').length,1)}
 const ev=log.flatMap(x=>x.events??x.ev??[]).filter(x=>typeof x==='string'||x.event);
 records.push({caseId:`${p}/${name}`,source,candidatePair:p,imageIdentity:orig.find(x=>x.candidatePair===(h?'D':p)).imageIdentity,containerIdentity:ids[p],startedAt:r.startedAt,finishedAt:r.finishedAt,fixtureIdentity:r.identity,preconditions:'README.md + manifest.sha256',steps:[script,...r.args],expected:'fixture and index assertions',actual:{exit:r.status,cuts:[lo,hi],providerHTTP:r.providerHTTP,blocksHTTP:h?second:null,approvalStatuses:approvals},httpStatus:[...new Set(r.requests.map(x=>x.status??null))],eventSequence:ev.length?ev:null,runtimeCount,sdkCreate,sdkStream,providerCallCount,authResolution,oauthRefresh,approvalCount:approvals.filter(s=>s===200).length,result:failed?'FAIL':'PASS',evidencePaths:[path,file,script]});
 }}records.sort((a,b)=>a.actual.cuts[0]-b.actual.cuts[0]);let last=-1;for(const x of records){assert.ok(x.actual.cuts[0]>last);last=x.actual.cuts[1];console.log(JSON.stringify(x))}results.push(...records);
}
for(const key of needed)assert.equal(results.filter(x=>x.source===key).length,1);
for(const key of 'A/bound B/bound C/bound D/bound D/dual D/dual2 D/draft H/agents2 H/auth H/locks H/dirs2 H/scope3 H/scope H/child H/childStats H/branch H/originalBranch H/identity H/restore H/prices H/invalid H/sse-steer H/sse-followUp H/post-steer H/post-followUp H/remote-steer H/remote-followUp H/switch-followUp H/compact-late H/ordered-button H/ordered-slash H/resume-natural H/resume-state-last H/resume-events-last H/billing-start H/billing-ui H/config-start H/config-ui'.split(' '))assert.ok(results.some(x=>x.caseId===key),key);
for(const scope of ['all','pass','H']){const r=results.filter(x=>scope==='all'||(scope==='pass'?x.result==='PASS':x.candidatePair==='H'));console.error(JSON.stringify({scope,n:r.length,...Object.fromEntries(['runtimeCount','sdkCreate','sdkStream','providerCallCount','authResolution','oauthRefresh','approvalCount'].map(k=>[k,r.reduce((n,x)=>n+x[k],0)]))}))}
