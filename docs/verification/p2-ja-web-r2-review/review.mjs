// Usage: node review.mjs <original Web JA2 archive> inside Docker, from this directory.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const ref=process.argv[2];
const read=f=>fs.readFileSync(f,'utf8').trim();
const json=f=>read(f).split('\n').filter(l=>l.startsWith('{')).map(JSON.parse);
for(const [path,want] of [[ref+'/manifest.sha256','20e3b1f2197d2952a3ebd765c3b2db7a1a5664e10847dad9921d1dbe968e99ab'],['ja2-review/SHA256SUMS','fcba33e2cd62fc4cfcd18a4d9084789962d3de56c7f5afb8694ef11dc322eb7f']])assert.equal(createHash('sha256').update(fs.readFileSync(path)).digest('hex'),want);
const steps=['validate','detail','cold-page','minimal','passive','list','open','hot-page','hot-page2','hot-full','stats','live-detail'];
const full=[0,1,1,0,0,2,1,0,0,0,0,0];
const scales=[...'SMLHXG'];
assert.deepEqual(read('ja2-review/results').split('\n'),scales.map(x=>x+' 0'));
for(const scale of scales){
 const log=json(`ja2-review/${scale}.log`);assert.deepEqual(log.map(x=>x.name),steps);
 const usage=({S:1000,L:100000})[scale]??10000;
 assert.equal(new Set(log.map(x=>x.inode)).size,1);
 for(const [i,r] of log.entries()){
  assert.equal(r.scale,scale);assert.equal(r.size,log[0].size+(i>6?132:0));assert.equal(r.live,i>=6);
  assert.ok(r.ranges.every(([method,pos,bytes])=>['sync','stream'].includes(method)&&pos===0&&[4096,r.size].includes(bytes)));
  assert.equal(r.ranges.filter(([,pos,n])=>pos===0&&n===r.size).length,full[i]);
  const stats=[1,10,11].includes(i),entries=usage+(scale==='S'?3:2)+(i>6?1:0);
  if(stats)assert.deepEqual(r.counts.slice(0,3),[1,entries,usage]);else assert.equal(r.counts[0]??0,0);
  if([1,2,7,8,11].includes(i))assert.equal(r.calls['session-reader.js:sliceActiveBranch'][2],entries);
  for(const key of ['session-runtime.js:startRpcSession','sdk.js:createAgentSession'])assert.equal(r.calls[key]?.[0]??0,+(i===6));
 }
 console.log(JSON.stringify({scale,stages:log.length,full,stats:log.map(x=>x.counts[0]??0),cold:log[1].counts[1],hot:log[10].counts[1],hotPageEntries:log[7].calls['session-reader.js:sliceActiveBranch'][2],initialBytes:log[0].size}));
}
const meter=json('ja2-review/meter.log');const by=name=>meter.find(x=>x.name===name);
const child=meter.find(x=>x.childId).child;
for(const name of ['warm','restart']){const x=by(name);assert.equal(x.seen,1);assert.equal(x.calls['resolve.js:refreshStoredOAuthCredential'],1);assert.ok(x.calls['sdk.js:createAgentSession']>0)}
for(const name of ['minimal','full','detail','stats','models','120chunks']){
 const r=by(name);const stream=+(name==='120chunks');assert.equal(r.n,stream);assert.equal(r.seen,0);
 for(const fn of ['startRpcSession','createAgentSession','refreshStoredOAuthCredential'])assert.ok(!Object.keys(r.calls).some(k=>k.endsWith(':'+fn)));
 assert.equal(r.calls['model-runtime.js:streamSimple']??0,stream);
 assert.equal(r.calls['session-stats.js:computeSessionStats']??0,+['detail','stats'].includes(name));
 if(!stream)assert.equal(r.reads[child],name==='models'?14518:4096);
}
assert.ok(read('ja2-review/meter.log').endsWith('PASS'));
const inconsistent=[...new Set(meter.flatMap(r=>Object.keys(r.calls??{})).map(x=>x.split(':')[1]).filter(k=>!read('ja2-review/meter.mjs').includes(k)))];
console.log(JSON.stringify({meterNamesAbsentFromProbe:inconsistent,child,childBytes:by('detail').reads[child],http120:by('120chunks').n}));
const old=json(ref+'/evidence/cases.jsonl');assert.equal(old.length,55);assert.ok(old.every(x=>x.runtimeCount===null));
for(const pair of 'ABCDEF'){
 const cases=old.filter(x=>x.candidatePair===pair);assert.ok(cases.every(x=>Number.isInteger(x.providerCallCount)&&Number.isInteger(x.approvalCount)));
 console.log(JSON.stringify({pair,attempts:cases.length,missingRuntime:cases.map(x=>x.caseId),missingOAuth:cases.filter(x=>x.oauthRefreshCount==null).length}));
}
