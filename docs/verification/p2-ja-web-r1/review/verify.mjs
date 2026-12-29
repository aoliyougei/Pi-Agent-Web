// Run from archive root in isolated Docker. Verify retained failures, not a PASS gate.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const read=f=>readFileSync('evidence/'+f,'utf8');
const lines=f=>read(f).trim().split('\n').map(JSON.parse);
for(const f of readdirSync('evidence',{recursive:true,withFileTypes:true}).filter(e=>e.isFile())){
 const text=readFileSync(f.parentPath+'/'+f.name,'utf8');
 assert.ok(!/authorization:|cookie:|Bearer [\w-]{16}|"(?:message|arguments|prefill|password|secret|access_token|options|apiKey)"\s*:/i.test(text),f.name);
}
const relay=lines('d-final/relay.jsonl');
for(const side of 'ABCD'){
 const row=lines('bound'+side)[0];assert.deepEqual(row.statuses,[200,200,200,200,403,200,403]);assert.deepEqual(row.levels,['off','off']);
 assert.ok(lines(side+'/first').some(x=>x.key==='pair'&&x.result==='PASS'));
 const file=side+(side==='D'?'/first':'/second');assert.ok(lines(file).some(x=>x.key==='unavailable'&&x.result==='PASS'));
}
for(const file of ['D/third','follow/fourth','checks/fifth','checks/sixth','supp/seventh','latest/eighth','ninth']){
 const rows=lines(file);const results=rows.filter(x=>typeof x.result==='string');console.log(file,results.map(x=>`${x.key}:${x.result}`).join(' '));
 for(const r of rows.filter(x=>x.mode==='late'&&x.hist)){
  assert.equal(r.pending,0);assert.equal(r.cache,'no-store');assert.deepEqual(r.audit,['accepted']);assert.equal(r.hist.at(-1).v,'permission');
  const list=relay.filter(x=>x.sid===r.id);const full=list.filter(x=>x.full),approval=list.filter(x=>x.cmd==='extension_ui_response');assert.equal(full.length,1);assert.equal(approval.length,1);assert.equal(approval[0].id,r.first.id);assert.ok(full[0].end<=approval[0].at&&approval[0].end<r.hist.at(-1).t);
  console.log('late',r.id,full[0].end,approval[0].end,r.hist.at(-1).t);
 }
}
for(const mode of ['before','after']){
 const x=lines('D/third').find(x=>x.mode===mode&&x.responses);assert.equal(x.posts.filter(p=>p.type==='extension_ui_response').length,mode==='before'?2:1);assert.equal(x.responses.length,1);assert.equal(x.responses[0].status,200);assert.deepEqual(x.audit,['accepted']);assert.deepEqual(x.pending,[]);
}
for(const row of lines('follow/fourth').filter(x=>x.ended)){assert.equal(row.enabled,true);assert.equal(row.remaining,0)}
for(const s of 'ABC'){
 const x=lines('H/j10-'+s+'.json')[0];assert.ok(x.client.ids.every((n,i)=>!i||n===1+x.client.ids[i-1]));assert.equal(x.client.markers.length,x.chunks);
 const a=x.rows.filter(r=>r.connection===x.conn);const stop=a.find(r=>r.kind==='destroy');const end=stop??a.at(-1);const block=a.findLast(r=>r.ok===false&&r.ms<=end.ms);
 console.log('TCP',s,x.chunks,x.client.ids.at(-1),stop?stop.ms-block.ms:'drain');
}
console.log('archive consistency verified');
