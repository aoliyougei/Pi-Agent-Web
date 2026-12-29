import fs from 'node:fs';
import assert from 'node:assert/strict';
const lines=f=>fs.readFileSync(f,'utf8').trim().split('\n').map(JSON.parse);
for(const side of ['A','D']) assert.deepEqual(lines(side+'/sizes'),lines('p2-ja/base3.jsonl').filter(r=>r.hash));
for(const file of ['dash','scale-S','scale-M','scale-L','scale-H','scale-X','groups']){
 const samples=['A','D'].map(side=>{
  const x=lines(side+'/'+file).at(-1);assert.equal(x.name,side);assert.equal(x.samples.length,22);assert.deepEqual(x.errors,[]);
  x.samples.forEach(({i,ms,requests},j)=>{assert.equal(i,j-2);assert.ok(ms>0);assert.equal(requests,0)});
  const a=x.samples.slice(2).map(r=>r.ms).sort((a,b)=>a-b);
  const stats=[(a[9]+a[10])/2,a[18],a[19]];assert.deepEqual(stats,[x.median,x.p95,x.max]);return stats;
 });
 const limits=samples[0].slice(0,2).map(b=>b+Math.max(.25*b,16.7));const within=limits.every((x,i)=>samples[1][i]<=x);
 console.log(JSON.stringify({file,samples,limits,within,scored:file.startsWith('scale-')}));if(file!=='groups')assert.ok(within);
}
