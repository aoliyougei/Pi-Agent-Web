import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
const read=f=>fs.readFileSync(f,'utf8');const json=f=>read(f).trim().split('\n').filter(x=>x.startsWith('{')).map(JSON.parse);
for(const [f,h] of Object.entries({'base3.jsonl':'c59c78ea0c1b6a435b96612ad44b62a52e911ced7b1caec870faf361ad82851a','ja2/score.jsonl':'53efc23f73f4bee8b5f83a067904df0de0ea7497ea7edb4bf857810a1206fb6e','ja2/SHA256SUMS':'2a07551458cedb3a2f6c88ecd47449e3697a78500bb24acd9277767de6d401f4'}))assert.equal(createHash('sha256').update(read(f)).digest('hex'),h);
const base=json('base3.jsonl'),score=json('ja2/score.jsonl'),summary=json('ja2/summary.jsonl');
const limits=[[60,100,220],[15,30,230],[220,350,240],[25,50,260],[1200,1600,360],[120,200,450],[750,1000,400],[35,70,550],[3200,4000,1000],[40,80,1700]];
let i=0;
for(const s of 'SMLHX'){
 const input=x=>x.scale===s&&x.hash;assert.deepEqual(base.find(input),score.find(input));
 for(const k of ['cold','hot']){
  const metrics=[base,score].map(arr=>{
   assert.equal(arr.length,147);assert.equal(arr.find(x=>x.scale===s&&x.openDelta!=null).openDelta,132);
   const r=arr.filter(x=>x.scale===s&&x.kind===k&&x.index>=0);const n=r.length;assert.equal(n,k==='hot'?20:s==='X'?2:5);
   const sort=key=>r.map(x=>x[key]).sort((a,b)=>a-b);const median=a=>(a[Math.floor(n/2)]+a[Math.floor((n-1)/2)])/2;
   const t=sort('ms');return [median(t),t[Math.ceil(.95*n)-1],sort('peakKiB').at(-1)/1024,median(sort('cpuMs')),t.at(-1)];
  });const row=summary.find(x=>x.s===s&&x.k===k);assert.deepEqual(row.r,metrics[1]);assert.deepEqual(row.budget,limits[i]);assert.ok(limits[i++].every((lim,j)=>metrics[1][j]<=lim));console.log(JSON.stringify({s,k,metrics,delta:metrics[1].map((x,j)=>+((x/metrics[0][j]-1)*100).toFixed(1)),pass:true}));
 }
}
const all=json('ja2/p2-trace.log');for(const [name,full,entries] of [['detail',1,1002],['passive',0,0],['list',2,0],['open',1,0],['stats',0,1003],['live-detail',0,1003]]){
 const row=all.find(x=>x.name===name);assert.equal(row.ranges.filter(([,a,b])=>a===0&&b===row.size).length,full);assert.deepEqual(row.counts.slice(0,2),entries?[1,entries]:[]);assert.equal(row.live,['open','stats','live-detail'].includes(name));}
const g=json('ja2/extra-client.log').filter(x=>x.scale==='G'&&x.kind==='hot'&&x.index>=0);assert.equal(g.length,20);const a=g.map(x=>x.ms).sort((a,b)=>a-b);assert.ok(g.every(x=>x.bodyBytes===1737209));console.log('G',(a[9]+a[10])/2,a[18]);assert.equal(read('ja2/results').trim().split('\n').filter(x=>x.endsWith(' 0')).length,5);assert.equal(read('ja2/score.exit').trim(),'0');console.log('verified');
