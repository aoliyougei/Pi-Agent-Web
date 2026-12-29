import assert from 'node:assert/strict';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
const pair=process.env.PAIR,base='http://127.0.0.1:30141',cwd='/tmp/j/home/project';
const api=async(path,data)=>{const r=await fetch(base+'/api/'+path,data?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}:{});assert.equal(r.status,200,path);return r.json()};
const start=new Date();const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const {sessionId:id}=await api('agent/new',{type:'ensure_session',provider:'phase2',modelId:'echo',cwd});const command=(type,opts)=>api('agent/'+id,{cwd,type,...opts});await command('prompt',{message:'seed'});await command('set_thinking_level',{level:'off'});
 const p=await browser.newPage({locale:'en-US',viewport:{width:1440,height:950}});p.setDefaultTimeout(6500);const errors=[];p.on('pageerror',e=>errors.push(e.name));const writes=[];p.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/api/agent/'+id)writes.push(r.postDataJSON()?.type)});
 await p.addInitScript(({id,cwd})=>localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd})),{id,cwd});await p.goto(base+'/?session='+id);
 const levels=[];for(let i=0;i<2;i++){if(i)await p.reload();await p.getByText('echo:seed',{exact:true}).first().waitFor();const btn=p.getByRole('button',{name:'Change reasoning level',exact:true});await btn.waitFor();levels.push(await btn.innerText())}
 const statuses=[];for(const path of ['health/live','health/ready','agent/version','sessions/'+id+'/state?cwd='+encodeURIComponent(cwd),'sessions/'+id+'/state?cwd='+encodeURIComponent('/tmp/j/home'),'files/tmp/j/home/project/expected.json?type=read&sessionId='+id+'&cwd='+encodeURIComponent(cwd),'files/tmp/j/outside.txt?type=read&sessionId='+id+'&cwd='+encodeURIComponent(cwd)]){const r=await fetch(base+'/api/'+path);statuses.push(r.status);await r.body?.cancel()}
 const data=await (await fetch('http://127.0.0.1:8085/counts')).json();const full=data.rows.filter(r=>r.full&&r.sid===id).length;
 console.log(JSON.stringify({pair,id,start,end:new Date(),levels,writes,errors,statuses,full}));assert.deepEqual(levels,['off','off']);assert.deepEqual(errors,[]);assert.ok(writes.every(x=>['get_tools','get_commands'].includes(x)));assert.equal(full,0);assert.deepEqual(statuses,[200,200,200,200,403,200,403]);
}finally{await browser.close()}
