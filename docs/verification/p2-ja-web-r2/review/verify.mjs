// Run from the archive root inside a Docker task container. stdout = per-case index.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const read=f=>fs.readFileSync(f,'utf8').trim(), rows=f=>read('evidence/'+f).split('\n').map(JSON.parse);
const identity=Object.fromEntries(read('TODO.md').split('\n').filter(l=>/^[A-FH] [0-9a-f]{64} /.test(l)).map(l=>{const [pair,...ids]=l.split(' ');assert.equal(ids.length,3);return [pair,ids]}));
const web=['5758cfa073d3fb0babb03b8d9b24bcaf043b2c51c07799551847ec1169881b02','c46ba1fe0eab3ffb778cd8a0e179a9d2de48b9bbae982841698ce46e9f854fd7','7fd54b42978d69ef40cd613ed23aa36bffe73a037f1d2217c17cc1f7b03a83dd'];
const rpc=['b3bdcd6c3127e06fd9cd62e05fe13adb4ba36c703b334145d5f92fd60684362c','c0f148d0c2aa952cc8e83c0601f5cc10350d744820efe30c7a4b7c61564c526b','90a0782452b1437fed900d70e5d1f1133e61176d75106588bfb21e5373e21b0e'];
const images=p=>[rpc['AC'.includes(p)?0:p==='E'?2:1],web['AB'.includes(p)?0:p==='F'?2:1],'31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4'];
const digest=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const relay=rows('D/proof/relay.jsonl');assert.equal(relay.length,3314);
const completed=new Set();let count=0;
for(const path of ['A/first','B/first','C/first','D/first','D/critical','D/rest','D/extra','D/next','D/reach','E/first','F/first']){
 const pair=path[0], data=rows(path);let start=0;
 for(const [i,x] of data.entries()){
  if(x.start===true)start=i;
  if(!x.startedAt||!x.key)continue;
  assert.equal(x.pair,pair);assert.equal(data[start].key,x.key);assert.ok(Date.parse(x.at)>=Date.parse(x.startedAt));
  assert.equal(x.result,path==='D/next'&&x.key==='pages'?'FAIL':'PASS');
  const trace=data.slice(start,i),script=path.endsWith('reach')?'evidence/D/reach.mjs':path.endsWith('next')?'ui/more.mjs':path.endsWith('extra')?'ui/extra.mjs':'ui/main.mjs';
  const actual={sessions:x.sessions,full:x.full,accepted:x.accepted,range:x.range};
  if(pair==='D'){
   const requests=relay.slice(...x.range);assert.equal(requests.filter(r=>r.full).length,x.full);
   if(x.result==='PASS')completed.add(x.key);
   if(['fullLive','fullEnded','checkLive','checkEnded'].includes(x.key)){
    const w=trace.find(y=>y.phase);const connected=w.ev.find(y=>y.event==='connected').t;
    assert.ok(w.events.find(y=>y[0]===w.phase)[1]<connected&&connected<=w.events.find(y=>y[0]==='release')[1]);
    assert.equal(x.full,1);assert.equal(x.accepted,1);assert.equal(w.hist.filter(y=>y.v!=='none').length,+w.live);assert.equal(w.posts.filter(y=>y.type==='extension_ui_response').length,+w.live);
    assert.equal(requests.filter(r=>r.id===w.rid&&r.status===200).length,1);
   }
  }
  const info={caseId:path+':'+x.key,candidatePair:pair,imageIdentity:images(pair),containerIdentity:identity[pair],startedAt:x.startedAt,finishedAt:x.at,fixtureIdentity:digest(script),preconditions:'README.md + rpc/boot.sh',steps:script+'#'+x.key,expected:'README.md + assertions in '+script,actual,httpStatus:x.httpStatus,eventSequence:trace.flatMap(t=>t.ev??t.events??[]).filter(t=>typeof t==='string'||t.event),runtimeCount:null,sessionStart:x.sessionStart,providerCallCount:x.providerCallCount,approvalCount:x.approvalCount,result:x.result,evidencePaths:['evidence/'+path+':'+(start+1)+'-'+(i+1),script]};
  console.log(JSON.stringify(info));count++;
 }
}
for(const k of 'A processed C D E cross delayed G H spa notify I J K L classify body fullLive checkLive late fullEnded checkEnded before after P race Q R usage merge replay stale same duplicate custom virtual costs unavailable pair pressure pages pagination switchLate'.split(' '))assert.ok(completed.has(k),k);
assert.deepEqual(rows('D/dual')[0].race.sort(),[200,404]);assert.equal(rows('D/dual')[0].accepted,1);
assert.equal(rows('H/edges').filter(x=>x.result==='PASS').length,4);assert.equal(rows('H/scope')[0].alert,0);
for(const p of 'ABCD'){assert.deepEqual(rows(p+'/bound')[0].statuses,[200,200,200,200,403,200,403]);assert.equal(rows(p+'/first').filter(x=>x.key==='pair'&&x.result==='PASS').length,1)}
const limits=[[41.75,42.80],[37.1,41.7],[39.65,93.75],[37.9,41.8],[36.8,41.6]];
const scores=read('review/ja2/score.jsonl').split('\n').map(JSON.parse).filter(x=>x.hash);
for(const p of 'AD'){
 assert.deepEqual(rows(p+'/proof/generated'),scores);
 for(const [j,s] of [...'SMLHXG'].entries()){
 const row=rows(p+'/'+(s==='G'?'groups':'scale-'+s)).at(-1);assert.equal(row.samples.length,22);assert.ok(row.samples.every((x,i)=>x.i===i-2&&x.requests===0&&x.ms>0));const a=row.samples.slice(2).map(x=>x.ms).sort((x,y)=>x-y);assert.deepEqual([row.median,row.p95,row.max],[(a[9]+a[10])/2,a[18],a[19]]);if(s!=='G'&&p==='D')assert.ok(row.median<=limits[j][0]&&row.p95<=limits[j][1]);console.error(p,s,row.median.toFixed(2),row.p95.toFixed(2),row.max.toFixed(2));
 }}
const h=read('evidence/H/status').split('\n');assert.equal(h.length,23);assert.deepEqual(h.filter(x=>!x.endsWith(' 0')).map(x=>x.split(' ')[0]),['admission-post-steer']);
for(const m of 'ABC')assert.match(read('evidence/H/tcp-'+m),/PASS witness/);
console.error('validated paired case rows',count,'D distinct passed keys',completed.size,'H attempts',h.length);
