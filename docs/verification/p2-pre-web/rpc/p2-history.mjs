// Generate exclusively in a fresh synthetic project. Does not import product code.
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const cwd=resolve(process.argv[2]), dir=cwd+'/.pi/sessions';
mkdirSync(dir,{recursive:true});
const timestamp='2026-12-01T00:00:00.000Z';
const usage=(n,total,reported=false)=>({input:n,output:n*2,cacheRead:n*3,cacheWrite:n*4,totalTokens:n*10,...(total===undefined?{}:{cost:{total,totalFromProvider:reported}})});
const assistant=(n,total)=>({type:'message',message:{role:'assistant',provider:'phase2',model:'echo',api:'phase2-test',content:[{type:'text',text:'fixture'}],stopReason:'stop',timestamp:1796083200000,usage:usage(n,total,true)}});
const rows=[
  {type:'message',message:{role:'user',content:'fixture',timestamp:1796083200000}},
  assistant(1,0),
  {type:'message',message:{role:'toolResult',toolName:'fixture',toolCallId:'fixture',content:[],timestamp:1796083200001,isError:false,usage:usage(2)}},
  {type:'compaction',summary:'fixture',firstKeptEntryId:'00000002',tokensBefore:30,usage:usage(3,0.125)},
  {type:'branch_summary',fromId:'00000003',summary:'fixture',usage:usage(4,0.25,true)},
  {type:'usage',kind:'cache_warm',provider:'phase2',model:'echo',usage:usage(5,0,true)},
  {type:'usage',kind:'other',provider:'fixture',model:'echo',usage:usage(6)},
  assistant(7,0.5),
];
const entries=rows.map((row,i)=>({...row,id:String(i).padStart(8,'0'),parentId:i===0?null:String(i===4?0:i-1).padStart(8,'0'),timestamp}));
const expected={tokens:{input:28,output:56,cacheRead:84,cacheWrite:112,total:280},cost:0.875,costSource:'mixed',coverage:{knownCount:5,missingCount:2},purposes:{conversation:[2,80,0.5,0],tool:[1,20,null,1],compaction:[1,30,0.125,0],branch_summary:[1,40,0.25,0],cache_warm:[1,50,0,0],unknown:[1,60,null,1]},models:{phase2:[3,130,0.5,0],fixture:[1,60,null,1],unattributed:[3,90,0.375,1]}};
for(const groups of [expected.purposes,expected.models]) assert.deepEqual([0,1,2,3].map(i=>Object.values(groups).reduce((sum,v)=>sum+(v[i]??0),0)),[7,280,0.875,2]);
const id='p2-mixed';
writeFileSync(`${dir}/${id}.jsonl`,[{type:'session',version:3,id,cwd,timestamp},...entries].map(x=>JSON.stringify(x)+'\n').join(''),{flag:'wx'});
writeFileSync(cwd+'/expected.json',JSON.stringify(expected),{flag:'wx'});
