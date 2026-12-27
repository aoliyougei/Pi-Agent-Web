// Run last, in the isolated fixture only, no prompts or provider calls.
import {api,ctl,root,cmd,cwd,f,tools,make} from './api.mjs';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import fs from 'node:fs';
assert.ok(root.startsWith('/tmp/pi111-joint-'));
const file=root+'/agent/auth.json';
const secret=randomBytes(24).toString('hex');
const configured=async()=>{const d=await api('auth/providers');assert.ok(!JSON.stringify(d).includes(secret));return d.apiKeyProviders.find(p=>p.id==='openai')?.configured};
const persisted=()=>fs.existsSync(file)&&fs.readFileSync(file,'utf8').includes(secret);
const restart=async()=>{console.log('restart',(await ctl('restart',true)).pid);await api('cwd/validate',{cwd})};
assert.equal(await configured(),false);assert.ok(!fs.existsSync(file)||!JSON.parse(fs.readFileSync(file)).openai);
const path='auth/api-key/openai';await api(path,{apiKey:secret});await restart();assert.ok(persisted());assert.equal(await configured(),true);const mode=fs.statSync(file).mode&511;assert.equal(mode&63,0);console.log('PASS persisted and masked',mode.toString(8));
await api(path,undefined,'DELETE');await restart();assert.ok(!persisted());assert.equal(await configured(),false);console.log('PASS removal persisted');
for(const name of ['none','explicit'])assert.deepEqual(await tools(f[name].id),[]);
console.log('PASS Chat only after restart');
const enabled=await api('subagents/settings');try{await api('subagents/settings',{enabled:true},'PUT');await restart();const id=await make('joint',['read']);await cmd(id,'reload');process.env.PI_CODING_AGENT_DIR=root+'/agent';const settings=await import('/usr/local/lib/node_modules/@aoliyougei/pi-web-agent-server/dist/dependencies/subagent-settings.js');const r=await fetch('http://127.0.0.1:8080/internal/v1/api/agent/'+id,{method:'POST',headers:{authorization:'Bearer '+fs.readFileSync(root+'/token','utf8').trim(),'content-type':'application/json'},body:JSON.stringify({type:'get_tools',cwd})});const list=(await r.json()).data.map(t=>t.name);console.log('settings',await api('subagents/settings'),'effective',settings.isBuiltInSubagentsEnabled(),'direct RPC',r.status,list);assert.ok(list.includes('Agent'))}finally{await api('subagents/settings',{enabled:enabled.enabled},'PUT')}
