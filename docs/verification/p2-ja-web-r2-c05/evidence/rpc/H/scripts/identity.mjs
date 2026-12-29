// H RPC container; only synthetic histories. Compare protected bytes in memory.
import {f,root,cwd,web,ctl,api,cmd,detail,q} from './api.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
const log=x=>console.log(JSON.stringify({at:new Date(),...x}));
const records=file=>fs.readFileSync(file,'utf8').trim().split('\n').map(JSON.parse);
const auth=root+'/agent/auth.json',original=fs.readFileSync(auth);
const models=(await api('models'+q)).modelList;
log({actual:models.filter(m=>m.provider==='joint').map(m=>[m.id,m.metadata?.pricing]),googleVisible:models.some(m=>m.provider==='google')});
const create=(provider,model)=>{const id=randomUUID(),file=cwd+'/.pi/sessions/'+id+'.jsonl';const rows=records(f.none.file);rows[0].id=id;for(const r of rows){if(r.type==='model_change')Object.assign(r,{provider,modelId:model});if(r.type==='thinking_level_change')r.thinkingLevel='off';if(r.message?.role==='assistant')Object.assign(r.message,{provider,model})}fs.writeFileSync(file,rows.map(x=>JSON.stringify(x)+'\n').join(''),{flag:'wx',mode:0o600});return {id,file}};
const calls=async()=> (await ctl('gate-state')).modelRequests;
const item=create('google-ai-ultra','gemini-helium'),other=create('openai','gpt-4o');const bytes=fs.readFileSync(item.file);
fs.writeFileSync('/tmp/H/ids',JSON.stringify([item.id,other.id]),{flag:'wx'});for(let i=0;i<2;i++){
 const {id,file}=item;const pid=(await ctl('restart',true)).pid;await api('cwd/validate',{cwd});await ctl('cut',true);const start=await calls(),cold=(await detail(id)).modelAvailability;const r=await fetch(web+'/agent/'+id+q,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({cwd,type:'prompt',message:'negative'})});const body=await r.json(),hot=(await cmd(id,'get_state')).modelAvailability;
 const data={id,pid,cold,hot,status:r.status,code:body.code,accepted:body.accepted,providerCallCount:await calls()-start,history:bytes.equals(fs.readFileSync(file)),credentials:original.equals(fs.readFileSync(auth))};log({...data,cut:await ctl('cut',true)});assert.deepEqual([cold.status,hot.status,r.status,body.code,body.accepted,data.providerCallCount,data.history,data.credentials],['unknown','unavailable',500,'prompt_rejected',false,0,true,true]);
}
const start=await calls();const cold=(await detail(other.id)).modelAvailability,hot=(await cmd(other.id,'get_state')).modelAvailability;log({id:other.id,cold,hot,providerCallCount:await calls()-start,credentials:original.equals(fs.readFileSync(auth))});assert.equal(hot.reason,'authentication_required');
