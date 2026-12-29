import fs from 'node:fs';import assert from 'node:assert/strict';
const dir='/tmp/j/home/project/.pi/sessions/';const target=dir+'pagination.jsonl';
assert.ok(!fs.existsSync(target));console.log({previouslyAbsent:true,at:new Date()});
const [header,user,assistant]=fs.readFileSync(dir+'p2-mixed.jsonl','utf8').split('\n').slice(0,3).map(JSON.parse);
const rows=Array.from({length:162},(_,i)=>({...([user,assistant][i%2]),id:String(i).padStart(8,'0'),parentId:i?String(i-1).padStart(8,'0'):null}));
assert.equal(rows.reduce((n,r)=>n+(r.message.usage?.totalTokens??0),0),810);
fs.writeFileSync(target,[{...header,id:'pagination'},...rows].map(r=>JSON.stringify(r)+'\n').join(''),{flag:'wx',mode:0o600});
