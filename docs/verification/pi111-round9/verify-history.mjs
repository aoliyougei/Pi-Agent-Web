// RPC fixture only. Correlate prompt timings without exporting content.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ctl,cwd} from './api.mjs';
const trace=await ctl('trace'),dir=cwd+'/.pi/sessions',checks=[];
for(const name of fs.readdirSync(dir).filter(n=>n.endsWith('.jsonl'))){
  const entries=fs.readFileSync(dir+'/'+name,'utf8').trim().split('\n').map(s=>JSON.parse(s));
  const id=entries[0].id;
  const posts=trace.filter(x=>x.url.includes(id)&&x.type==='prompt').map(x=>x.at);
  const messages=entries.map(e=>e.message).filter(Boolean);
  const users=messages.filter(m=>m.role==='user').map(m=>typeof m.content==='string'?m.content:m.content[0]?.text);
  if(users[0]==='home'){
    assert.deepEqual(users,['home','first','second']);assert.equal(posts.length,3);
    const replies=messages.filter(m=>m.role==='assistant').length-1;
    assert.equal(replies,2);checks.push({id,posts,replies,ordered:true});
  }else if(users.includes('slow-steer')){
    const slow=users.filter(s=>s?.startsWith('slow-'));
    assert.deepEqual(slow,['slow-first','slow-steer','slow-follow']);checks.push({id,posts,partialOrder:true});
  }else if(users.includes('open-channel')){
    const compactions=entries.filter(e=>e.type==='compaction').length;
    const operations=trace.filter(x=>x.url.includes(id)&&['compact','abort_compaction'].includes(x.type)).map(x=>x.type);
    checks.push({id,compactions,operations});
  }
}
console.log(JSON.stringify(checks,null,2));
