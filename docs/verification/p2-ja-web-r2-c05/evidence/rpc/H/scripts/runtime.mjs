// Run only inside the disposable RPC peer.
import {api,cmd,ask,ctl,stats,wait,idle,tools,make,f,web,root,cwd,b,pid,detail,q} from './api.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
const mode=process.argv[2],rpc='http://127.0.0.1:8080/internal/v1';
const auth={authorization:'Bearer '+fs.readFileSync(root+'/token','utf8').trim()};
const validate=()=>api('cwd/validate',{cwd});await validate();
async function restart(){const current=(await ctl('fixture')).pid;const after=await ctl('restart',true);assert.notEqual(current,after.pid);console.log('RPC restart',current,'->',after.pid);await validate()}
const records=file=>fs.readFileSync(file,'utf8').trim().split('\n').map(s=>JSON.parse(s));
const count=id=>records(f[id].file).filter(r=>r.type==='compaction').length;
if(mode==='credential'){
 const cfg=await api('models-config');const actual=()=>JSON.parse(fs.readFileSync(root+'/agent/models.json')).providers.joint.apiKey;
 const save=()=>api('models-config',cfg,'PUT');const p=cfg.providers.joint;p.apiKey='JOINT_LOCAL_KEY';await save();
 p.apiKey=(await api('models-config')).providers.joint.apiKey;assert.ok(p.apiKey&&p.apiKey!=='JOINT_LOCAL_KEY');await save();assert.equal(actual(),'JOINT_LOCAL_KEY');
 const original=p.baseUrl;p.baseUrl+='/';await save();assert.equal(actual(),undefined);p.baseUrl=original;p.apiKey='JOINT_LOCAL_KEY';await save();console.log('PASS masked, same URL retained, changed URL removed, reconfigured');await restart();
}
if(mode==='dirs'){
 await api('cwd/validate',{cwd:b});const ids=async path=>(await api('sessions?force=1'+(path?'&cwd='+encodeURIComponent(path):''))).sessions.map(s=>s.id);
 const g=await ids(),a=await ids(cwd),other=await ids(b);const bid=records(b+'/.pi/sessions/b.jsonl')[0].id;
 console.log('global/A/B',g.length,a.length,other.length,'B id',bid);assert.ok([g,a,other].every(l=>l.includes(f.global.id)));assert.ok(!g.includes(f.copy.id)&&a.includes(f.copy.id)&&!other.includes(f.copy.id));assert.ok(!g.includes(bid)&&!a.includes(bid)&&other.includes(bid));
 await restart();const id=f.copy.id;const start=(await ctl('trace')).length;const d=await detail(id);const state=await cmd(id,'get_state');console.log('cold',d.filePath===f.copy.file,state.model?.id,state.thinkingLevel);assert.equal(state.thinkingLevel,'off');assert.equal(state.model.id,'echo');assert.equal(d.filePath,f.copy.file);await cmd(id,'set_auto_compaction',{enabled:false});await ask(id,'continued-A');const trace=(await ctl('trace')).slice(start);assert.ok(!trace.find(t=>t.url.split('?')[0].endsWith('/sessions')));assert.ok(fs.readFileSync(f.copy.file,'utf8').includes('continued-A'));console.log('cold trace',trace.map(t=>t.type??t.url.split('?')[0].split('/').slice(-2)[0]));
}
if(mode==='branch'){
 const id=f.copy.id;await cmd(id,'get_state');const d=await detail(id);const src=fs.readFileSync(d.filePath,'utf8');const files=new Set([d.filePath]);
 for(const kind of ['clone','fork']){const body=kind==='clone'?{leafId:d.leafId}:{entryId:d.context.entryIds[d.context.messages.findLastIndex(m=>m.role==='user')]};const r=await cmd(id,kind,body);console.log(kind,body,r.cancelled,r.newSessionId);assert.ok(!r.cancelled&&r.newSessionId);const child=await detail(r.newSessionId);console.log('child',child.filePath,child.context.messages.length);assert.ok(child.filePath.startsWith(cwd+'/.pi/sessions/'));assert.ok(!files.has(child.filePath));files.add(child.filePath);assert.equal(records(child.filePath)[0].cwd,cwd);await ask(r.newSessionId,'child-'+kind);assert.ok(fs.readFileSync(child.filePath,'utf8').includes('child-'+kind));assert.ok(fs.readFileSync(d.filePath,'utf8')===src);}
}
if(mode==='locks'){
 await restart();const cli=(name,sync)=> (sync?spawnSync:spawn)('pi',['--mode','rpc','--no-extensions','--session',f[name].file],{cwd,env:{...process.env,HOME:root,PI_CODING_AGENT_DIR:root+'/agent'},timeout:12000,encoding:'utf8'});
 await cmd(f.copy.id,'get_state');const refused=cli('copy',true);console.log('CLI conflict',refused.status,/Session is already owned/.test(refused.stderr+refused.stdout));assert.ok(refused.status&&/Session is already owned/.test(refused.stderr+refused.stdout));
 const c=cli('cancel');let out='';c.stdout.on('data',d=>out+=d);c.stdin.write('{"type":"get_state"}\n');try{await wait(()=>out.includes('"command":"get_state"'));for(const suffix of ['','/events']){const r=await fetch(web+'/agent/'+f.cancel.id+suffix+q,{signal:AbortSignal.timeout(5000),...(!suffix?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({cwd,type:'get_state'})}:{})});console.log('RPC conflict via Web',suffix,r.status,r.headers.get('content-type'));assert.equal(r.status,409);const text=await r.text();console.log(text.slice(0,170));assert.ok(!text.includes('resync_required'));} }finally{c.kill('SIGTERM');await once(c,'exit')};await cmd(f.cancel.id,'get_state');console.log('CLI released');
}
if(mode==='duplicate'){
 await ctl('collision',true);await restart();for(const path of ['sessions/'+f.duplicate.id,'agent/'+f.duplicate.id+'/events']){const r=await fetch(web+'/'+path+q,{signal:AbortSignal.timeout(3000)});console.log(path,r.status);assert.equal(r.status,409);console.log((await r.text()).slice(0,170))}
}
if(mode==='auth'){
 for(const [label,headers,status] of [['missing',{},401],['wrong',{authorization:'Bearer '+crypto.randomUUID()},401],['valid',auth,200]]){const r=await fetch(rpc+'/version',{headers});console.log(label,r.status);assert.equal(r.status,status);if(status===200){const v=await r.json();console.log(v);assert.deepEqual(v,await api('agent/version'))}}
 console.log('token mode',(fs.statSync(root+'/token').mode&511).toString(8));const outside=root+'/outside.txt';fs.writeFileSync(outside,'OUTSIDE_FIXTURE');if(!fs.existsSync(cwd+'/external.txt'))fs.symlinkSync(outside,cwd+'/external.txt');
 for(const [path,expected] of [[cwd+'/types/a.ts',200],[outside,403],[cwd+'/external.txt',403]]){const r=await fetch(web+'/files/'+path.slice(1)+'?type=read&sessionId='+f.copy.id+'&cwd='+encodeURIComponent(cwd));console.log('read',path.split('/').pop(),r.status);const text=await r.text();assert.equal(r.status,expected);assert.equal(text.includes('PLAIN_MARKER'),expected===200);assert.ok(!text.includes('OUTSIDE_FIXTURE'))}
}
if(mode==='cancel'){
 const id=f.cancel.id;await cmd(id,'set_model',{provider:'joint',modelId:'echo'});await cmd(id,'set_auto_compaction',{enabled:false});for(let i=0;i<3;i++)await ask(id,'pre-cancel '+i);const n=count('cancel');await ctl('gate',true);
 try{const result=cmd(id,'compact').catch(e=>e.message);await wait(async()=>(await ctl('gate-state')).waiting>0);assert.equal((await cmd(id,'get_state')).isCompacting,true);await cmd(id,'abort_compaction');await idle(id);console.log('cancelled',await result,'compactions',n,count('cancel'));assert.equal(count('cancel'),n)}finally{await ctl('release',true)}assert.equal((await ask(id,'after cancel')).at(-1).content[0].text,'echo:after cancel');console.log('PASS continue');
}
if(mode==='auto'){
 const id=f.auto.id;await ctl('auto',true);await restart();const n=count('auto');await cmd(id,'set_auto_compaction',{enabled:true});await cmd(id,'prompt',{message:'automatic'});await wait(()=>count('auto')>n);await idle(id);console.log('auto compactions',n,count('auto'));await cmd(id,'set_auto_compaction',{enabled:false});assert.equal((await ask(id,'after auto')).at(-1).content[0].text,'echo:after auto');
}
if(mode==='stats'){
 const id=process.argv[3];const d=await detail(id);const ledger=()=>records(d.filePath).map(r=>r.message?.usage??r.usage).filter(Boolean).map(u=>u.cost?.total);console.log('before',ledger(),await stats(id));await cmd(id,'set_auto_compaction',{enabled:false});await cmd(id,'compact');await idle(id);const after=await stats(id);console.log('after',ledger(),after);assert.equal(after[1],'mixed');assert.ok(Math.abs(ledger().reduce((x,y)=>x+y,0)-after[0])<1e-8);await restart();assert.deepEqual(await stats(id),after);console.log('PASS persisted');
}
if(mode==='cursor'){
 const id=f.default.id;for(let i=0;i<1005;i++)await cmd(id,'set_session_name',{name:'ev-'+i});const path='/agent/'+id+'/events'+q;const r=await fetch(rpc+'/api'+path,{headers:{...auth,'last-event-id':'1'}});console.log('RPC',r.status);assert.equal(r.status,409);assert.equal((await r.json()).error.code,'resync_required');const res=await fetch(web+path+'&cursor=1',{signal:AbortSignal.timeout(5000)});const control=await res.text();console.log('Web',res.status,control,(await ctl('trace')).at(-1).cursor);assert.equal(res.status,200);assert.match(control,/resync_required/);
}
