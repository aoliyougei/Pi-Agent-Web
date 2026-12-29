import {mkdirSync,openSync,writeSync,closeSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
process.umask(0o077);
for (const [scale,count] of Object.entries({S:1000,M:10000,L:100000,H:10000,X:10000})) {
  const cwd='/tmp/p2-ja/'+scale, dir=cwd+'/.pi/sessions';
  mkdirSync(dir,{recursive:true});
  const file=dir+'/fixture.jsonl', id='p2-scale-'+scale, timestamp='2026-12-01T00:00:00.000Z';
  const hash=createHash('sha256'), fd=openSync(file,'wx');
  function line(data){const text=JSON.stringify(data)+'\n';hash.update(text);assert.equal(writeSync(fd,text),text.length);}
  line({type:'session',version:3,id,cwd,timestamp});
  const pad='x'.repeat(({H:10000,X:52000})[scale]??0);
  let parentId='ffffffff';
  line({type:'thinking_level_change',id:parentId,parentId:null,timestamp,thinkingLevel:'off'});
  for(let i=0;i<count;i++){
    const key=i.toString(16).padStart(8,'0');
    const cost=[{total:0,totalFromProvider:true},{total:0.125},undefined,{total:0.25,totalFromProvider:true}][i%4];
    line({type:'usage',id:key,parentId,timestamp,kind:i%2?'fixture':'cache_warm',provider:'offline',model:'echo'+(i%64),note:pad,usage:{input:1,output:2,cacheRead:3,cacheWrite:4,totalTokens:10,cost}});
    parentId=key;
  }
  closeSync(fd);
  console.log(JSON.stringify({scale,count,bytes:statSync(file).size,hash:hash.digest('hex')}));
  const res=await fetch('http://127.0.0.1:30141/api/cwd/validate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({cwd})});assert.equal(res.status,200);
}
