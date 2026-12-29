import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const read=f=>fs.readFileSync('p2-ja/'+f,'utf8');
const json=f=>read(f).trim().split('\n').filter(x=>x.startsWith('{')).map(JSON.parse);
for(const [f,h] of Object.entries({'base3.jsonl':'c59c78ea0c1b6a435b96612ad44b62a52e911ced7b1caec870faf361ad82851a','rpc-r1/score.jsonl':'c435a11df1d856dca8f8b89fbfa612bf7c8792a17783ff513dbb5daf1bd24be1','rpc-r1/SHA256SUMS':'ac3ff978c82b4a2a96069e29c04c8e1991cddaffbbe41db81c0d246e601ff551','rpc-old/SHA256SUMS':'7a1689d837b806bef2ed3b19084236345af177963df00ad8d4f464c459befbf3','rpc-race/race1':'575fd409d091f848b049022e8d55c287ea351f46bad04356aac43ce76bdd4863'}))assert.equal(createHash('sha256').update(read(f)).digest('hex'),h);
const base=json('base3.jsonl'),score=json('rpc-r1/score.jsonl'),summary=json('rpc-r1/summary.jsonl');
const limits=[[60,100,220],[15,30,230],[220,350,240],[25,50,260],[1200,1600,360],[120,200,450],[750,1000,400],[35,70,550],[3200,4000,1000],[40,80,1700]];
let i=0;
for(const s of 'SMLHX'){
  const input=x=>x.scale===s&&x.hash;
  assert.deepEqual(base.find(input),score.find(input));
  for(const k of ['cold','hot']){
    const metrics=[base,score].map(arr=>{
      assert.equal(arr.length,147);assert.equal(arr.find(x=>x.scale===s&&x.openDelta!=null).openDelta,132);
      const r=arr.filter(x=>x.scale===s&&x.kind===k&&x.index>=0);
      const n=r.length;assert.equal(n,k==='hot'?20:s==='X'?2:5);
      const sort=key=>r.map(x=>x[key]).sort((a,b)=>a-b);
      const median=a=>(a[Math.floor(n/2)]+a[Math.floor((n-1)/2)])/2;
      const t=sort('ms');return [median(t),t[Math.ceil(.95*n)-1],sort('peakKiB').at(-1)/1024,median(sort('cpuMs')),t.at(-1)];
    });
    const row=summary.find(x=>x.s===s&&x.k===k);assert.deepEqual(row.metrics,metrics);assert.deepEqual(row.budget,limits[i]);
    assert.ok(limits[i++].every((lim,j)=>metrics[1][j]<=lim));console.log(JSON.stringify({s,k,metrics,pass:true}));
  }
}
for(const side of ['rpc-old','rpc-r1']){
 const all=json(side+'/diag2');for(const [name,full,entries] of [['detail',1,1003],['passive',0,0],['list',2,0],['open',1,0],['stats',0,1004],['live-detail',0,1004]]){
 const row=all.find(x=>x.name===name);assert.equal(row.ranges.filter(([,a,b])=>a===0&&b===row.size).length,full);assert.deepEqual(row.counts.slice(0,2),entries?[1,entries]:[]);if(name==='passive')assert.equal(row.live,false);
 }
 const g=json(side+'/extra.jsonl').filter(x=>x.scale==='G'&&x.kind==='hot'&&x.index>=0);assert.equal(g.length,20);const med=k=>{const a=g.map(x=>x[k]).sort((a,b)=>a-b);return (a[9]+a[10])/2};console.log(JSON.stringify({side,diagnostic:'matched',G:['ms','cpuMs','ttfb','bodyBytes'].map(med)}));
}
assert.equal(read('rpc-r1/results').trim().split('\n').filter(x=>x.endsWith(' 0')).length,12);
console.log('verified');
