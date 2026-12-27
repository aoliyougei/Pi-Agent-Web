// In the Chromium container after A/B/C. Exclude the already accepted write(false) frame.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const results=[];
for(const mode of ['A','B','C']){
  const data=JSON.parse(fs.readFileSync(`/tmp/j10-${mode}.json`));
  const {rows,conn,frames,client}=data;
  const own=rows.filter(r=>r.connection===conn);
  const waits=own.flatMap((w,i)=>{
    if(w.kind!=='write'||w.ok)return [];
    const end=own.slice(i+1).find(e=>['drain','destroy'].includes(e.kind));
    return end?[{id:w.id,ms:end.ms-w.ms,kind:end.kind}]:[];
  });
  const block=waits.sort((a,b)=>b.ms-a.ms)[0];
  let bytes=0,cross;
  for(const [n,len] of frames){
    if(n<=block.id)continue;
    const before=bytes;bytes+=len;
    if(!cross&&bytes>8388608)cross={n,before,after:bytes};
  }
  const cursor=rows.find(e=>e.kind==='open'&&!e.side&&e.connection!==conn)?.cursor;
  const replay=cursor?frames.filter(([n])=>n>cursor):[];
  assert.equal(block.kind,mode==='A'?'drain':'destroy');
  assert.equal(!!cross,mode==='B');assert.equal(block.ms>=29950,mode==='C');
  results.push({mode,conn,block,cross,cursor,replay:replay.length,replayBytes:replay.reduce((s,f)=>s+f[1],0),ids:client.ids.length,markers:client.markers.length});
  fs.copyFileSync(`/tmp/j10-${mode}.json`,`/tmp/ui9/j10-${mode}.json`,fs.constants.COPYFILE_EXCL);
}
console.log(JSON.stringify(results,null,2));
