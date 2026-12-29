// Generate only external fixture copies in /tmp/joint. Capture cuts before process restarts.
import fs from 'node:fs';import assert from 'node:assert/strict';
const read=f=>fs.readFileSync(f,'utf8'),write=(f,t)=>fs.writeFileSync(f,t,{flag:'wx'});
const replace=(src,p,q)=>{assert.ok(src.includes(p),p);return src.replace(p,()=>q)};
if(process.argv[2]==='rpc'){
 write('setup2.mjs',replace(read('setup.mjs'),'defaultActive:false','defaultActive:true'));
 write('watch.mjs',replace(read('observe.mjs'),'{sequence:sequence++','{pid:process.pid,sequence:sequence++'));
 let b=read('bootstrap.mjs').replace("'./setup.mjs'","'./setup2.mjs'");
 b=replace(b,"...(existsSync('/tmp/observe-on') ? {NODE_OPTIONS:'--import=/tmp/joint/observe.mjs'} : {})","NODE_OPTIONS:'--import=/tmp/joint/watch.mjs'");
 b=replace(b,"relay.prependListener('request',req=>{","relay.prependListener('request',(req,res)=>{");
 b=replace(b,'globalThis.trace.push(row);',"globalThis.trace.push(row);res.once('close',()=>{row.status=res.statusCode;row.finished=Date.now()});");
 const ctl=`
 const windowRows=async()=> (await readFile('/tmp/j/cuts','utf8')).trim().split('\\n').map(JSON.parse);
 const cut=async()=>{const prev=(await windowRows()).length;child.kill('SIGUSR2');for(let i=0;i<400;i++){await delay(10);const w=await windowRows();if(w.length===prev+1)return {...w.at(-1),index:prev}}throw Error('no cut')};
 if(url.pathname==='/cut'&&req.method==='POST')return json(await cut());
 if(url.pathname==='/sample')return json({http:modelRequests,rows:trace.map(t=>({at:t.at,method:t.method,status:t.status,cmd:t.type,path:t.url.split('?')[0],cursor:t.cursor}))});
 `;
 b=replace(b,"writeFileSync('run.mjs',s);",`change("if (url.pathname === '/fixture')",${JSON.stringify(ctl)}+"if (url.pathname === '/fixture')");\nchange("await new Promise(resolve => { child.once", "await cut();await new Promise(resolve => { child.once");\nwriteFileSync('run.mjs',s);`);
 write('boot-h.mjs',b);
 let id=read('history-check.mjs');id=replace(id,'for(let i=0;i<2;i++){',`fs.writeFileSync('/tmp/H/ids',JSON.stringify([item.id,other.id]),{flag:'wx'});for(let i=0;i<2;i++){`);
 id=replace(id,"const start=await calls(),cold=",`await ctl('cut',true);const start=await calls(),cold=`);
 id=replace(id,'log(data);assert.deepEqual',"log({...data,cut:await ctl('cut',true)});assert.deepEqual");write('identity.mjs',id);
}else{
 write('resume.mjs',replace(read('resume-blocks.mjs'),'for await (const buf of req)',"console.log(JSON.stringify({event:'blocks-request',at:Date.now()}));for await (const buf of req)"));
 const ids=process.argv.slice(3);if(ids.length){let s=read('edges.mjs');assert.equal(ids.length,6);for(const id of ids){assert.match(id,/^[0-9a-f-]{36}$/);s=replace(s,s.match(/'[0-9a-f-]{36}'/)[0],`'@${id}'`)}write('edges2.mjs',s.replaceAll("'@","'"))}
}
