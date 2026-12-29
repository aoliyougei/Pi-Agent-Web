import fs from 'node:fs';import {execFileSync} from 'node:child_process';import assert from 'node:assert/strict';
process.umask(0o077);const cwd='/tmp/j/home/project';fs.mkdirSync(cwd,{recursive:true});
execFileSync('node',['p2-history.mjs',cwd]);
const dir=cwd+'/.pi/sessions/';const [header,user,assistant]=fs.readFileSync(dir+'p2-mixed.jsonl','utf8').split('\n').slice(0,3).map(JSON.parse);
for(const id of ['zero','missing','unavailable','groups','empty','same']){
 const h={...header,id};const lines=[h,user];const a=structuredClone(assistant);
 if(id==='unavailable'){a.message.provider='unconfigured-test';a.message.model='absent';}
 if(id==='missing')delete a.message.usage.cost;
 if(id!=='empty')lines.push(a);
 if(id==='groups')for(let i=0;i<10000;i++)lines.push({type:'usage',id:(i+2).toString(16).padStart(8,'0'),parentId:(i+1).toString(16).padStart(8,'0'),timestamp:h.timestamp,kind:'fixture',provider:'offline',model:'echo'+i,usage:{input:1,output:2,cacheRead:3,cacheWrite:4,totalTokens:10,cost:{total:0.125}}});
 fs.writeFileSync(dir+id+'.jsonl',lines.map(x=>JSON.stringify(x)+'\n').join(''),{flag:'wx'});
}
assert.equal(fs.readdirSync(dir).length,7);
