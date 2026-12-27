// Add invalid upstream totals with valid fallback parts to a loopback fixture only.
import {api,cmd,make,ask,stats,cwd} from './api.mjs';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
const cfg=await api('models-config');const original=structuredClone(cfg);let total;
const server=createServer(async(req,res)=>{for await(const chunk of req)void chunk;const usage={prompt_tokens:10,completion_tokens:2,total_tokens:12,cost:0.1,is_byok:true,cost_details:{upstream_inference_cost:total,upstream_inference_prompt_cost:0.6,upstream_inference_completions_cost:0.3}};res.writeHead(200,{'content-type':'text/event-stream'});for(const choice of [{delta:{role:'assistant',content:'test'},finish_reason:null},{delta:{},finish_reason:'stop'}])res.write('data: '+JSON.stringify({id:'j111',object:'chat.completion.chunk',choices:[{index:0,...choice}],...(choice.finish_reason?{usage}:{})})+'\n\n');res.end('data: [DONE]\n\n')});server.listen(8089,'127.0.0.1');
try{
 await api('cwd/validate',{cwd});const p=cfg.providers.openrouter;p.baseUrl='http://127.0.0.1:8089/v1';p.apiKey='JOINT_LOCAL_KEY';await api('models-config',cfg,'PUT');const id=await make('openrouter');await cmd(id,'set_auto_compaction',{enabled:false});
 for(total of [-1,'invalid',0]){const msg=(await ask(id,'test')).at(-1);const cost=msg.usage.cost;console.log('upstream',total,'provider',msg.provider,'usage',cost.total,cost.totalFromProvider,'stats',await stats(id));assert.equal(msg.provider,'openrouter');assert.equal(cost.total,total===0?0.1:0.014);assert.equal(cost.totalFromProvider,total===0)}
}finally{server.close();original.providers.openrouter.apiKey='JOINT_LOCAL_KEY';await api('models-config',original,'PUT')}
