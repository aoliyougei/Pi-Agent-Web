import assert from 'node:assert/strict';
import fs from 'node:fs';
import {api,cmd,ctl,make,web,root,cwd,b,f,pid,detail} from './api.mjs';
const id=f.copy.id,auth={authorization:'Bearer '+fs.readFileSync(root+'/token','utf8').trim()};
async function wrong(status){
  const codes=[];
  for(const [base,headers] of [[web,{}],['http://127.0.0.1:8080/internal/v1/api',auth]]){
    const r=await fetch(base+'/sessions/'+id+'?cwd='+encodeURIComponent(b),{headers});const text=await r.text();codes.push(r.status);
    assert.equal(r.status,status);assert(!text.includes('continued-A')&&!text.includes('seed-copy')&&!text.includes('"messages"'));
  }
  console.log('wrong scope',codes,'no history');
}
await api('cwd/validate',{cwd});await api('cwd/validate',{cwd:b});
await cmd(id,'get_state');await wrong(403);
const next=await ctl('restart',true);assert.notEqual(next.pid,pid);console.log('restart',pid,next.pid);
await api('cwd/validate',{cwd});await api('cwd/validate',{cwd:b});await wrong(404);
assert.equal((await detail(id)).filePath,f.copy.file);await cmd(id,'get_state');await wrong(403);
const state=await cmd(f.default.id,'get_state');console.log('thinking',state.thinkingLevel,state.model);assert.equal(state.thinkingLevel,'off');
const ids=async x=>(await api('sessions?force=1'+(x?'&cwd='+encodeURIComponent(x):''))).sessions.map(s=>s.id);
const g=await ids(),a=await ids(cwd),other=await ids(b);console.log('counts',g.length,a.length,other.length);assert([g,a,other].every(x=>x.includes(f.global.id)));
const empty=await make();const result=await cmd(empty,'clone');assert.equal(result.cancelled,true);console.log('PASS empty clone cancelled');
