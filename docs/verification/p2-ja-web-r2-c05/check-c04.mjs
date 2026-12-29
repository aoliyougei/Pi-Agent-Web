import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const [root,old,prior]=process.argv.slice(2),read=p=>fs.readFileSync(p,'utf8'),lines=p=>read(p).trim().split('\n'),json=p=>lines(p).map(JSON.parse);
assert.equal(createHash('sha256').update(read(root+'/SHA256SUMS')).digest('hex'),'fad1c327a8fcee41f49920e69f71512db82c1e4096331bc3453c1ab107aaaeb1');
for(const name of ['meter.mjs','meter.log'])assert.equal(read(root+'/'+name),read(prior+'/ja2-review/'+name));
for(const i of [3,4]){
 const raw=read(`${root}/probe${i}.jsonl`);assert.equal(raw.replaceAll('resolveProviderAuth','authResolution'),read(root+(i===3?'/meter.log':'/paths.log')));
 const data=raw.trim().split('\n');assert.equal(data.pop(),'PASS');const rows=data.map(JSON.parse),{child,parent}=rows.find(x=>x.childId);assert.notEqual(child,parent);
 for(const name of ['minimal','full','detail','stats','models','120chunks']){
 const {n,seen,calls,reads}=rows.find(x=>x.name===name);assert.equal(n,+(name==='120chunks'));assert.equal(seen,0);assert.equal(calls['session-stats.js:computeSessionStats']??0,+['detail','stats'].includes(name));assert.equal(calls['resolve.js:resolveProviderAuth']??0,n);
 if(name==='120chunks')continue;
 const expected=name==='models'?14518:4096;
 if(i===3)assert.equal(reads[child],expected);else{
 const paths=Object.entries(reads).filter(([k])=>k.startsWith(child+'|'));let bytes=0;
 for(const [key,num] of paths){const [,size,offset,len,stack]=key.split('|');assert.equal(+size,10422);assert.equal(+offset,0);assert.match(stack,name==='models'?/readSessionRelationEntries/:/readSessionHeader:directoryCandidates/);bytes+=num*Number(len)}assert.equal(bytes,expected);
 }}console.log({i,parent,child,match:true});
}
const original=json(old+'/evidence/cases.jsonl'),post=json(prior+'/evidence/packed/cases.jsonl');const calculated=original.map(r=>({original:r.caseId,result:r.result,followup:post.filter(x=>x.source===r.caseId&&x.result==='PASS').map(x=>x.caseId)}));assert.deepEqual(calculated,json(root+'/source-map.jsonl'));assert.equal(calculated.filter(x=>x.followup.length).length,43);console.log({original:original.length,post:post.length,linked:43});
