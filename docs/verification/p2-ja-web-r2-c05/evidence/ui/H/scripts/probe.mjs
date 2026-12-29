import {api,ctl,make,detail,cmd,f,cwd,q,tools,stats,ask,web} from './api.mjs';
import assert from 'node:assert/strict';
const mode=process.argv[2];
await api('cwd/validate',{cwd});
if(mode==='billing'){
 for(const name of ['usage','costs','explicit'])console.log(name,await stats(f[name].id));
 const id=await make('openrouter');console.log('openrouter',id);
 await cmd(id,'set_auto_compaction',{enabled:false});
 let sum=0;
 for(const [key,total] of Object.entries({bill:0.125,zero:0,byok:0.8,nulltotal:1,omitted:null,incomplete:null,negative:null,badnum:null})){
 const m=(await ask(id,key)).at(-1);const cost=m?.usage?.cost;const pair=await stats(id);const request=(await ctl('meter')).received.at(-1);
 console.log(JSON.stringify({key,model:m.model,provider:m.provider,stop:m.stopReason,request,cost,pair}));
 assert.equal(request.scenario,key);assert.equal(m.provider,'openrouter');assert.equal(m.stopReason,'stop');assert.equal(cost.totalFromProvider===true,total!==null);assert.ok(Math.abs(cost.total-(total??0.014))<1e-8);sum+=cost.total;assert.ok(Math.abs(pair[0]-sum)<1e-8);assert.equal(pair[1],total===null?'mixed':'provider');
 }
}
if(mode==='tools'){
 const id=await make('joint',['read']);console.log('tools',id,await tools(id));assert.ok((await tools(id)).includes('meter'));
 await cmd(id,'set_auto_compaction',{enabled:false});
 for(const key of ['badjson','badschema','validmeter','readat','readplain','readspace','readnormal']){
 const n=(await ctl('meter')).executions;
 const msgs=await ask(id,key);const last=msgs.at(-1);const result=msgs.at(-2);const call=msgs.at(-3)?.content?.find?.(x=>x.type==='toolCall');
 const delta=(await ctl('meter')).executions-n;const text=result?.content?.[0]?.text;
 console.log(JSON.stringify({key,delta,callId:call?.toolCallId??call?.id,err:call?.argumentsError,id:result?.toolCallId,failed:result?.isError,text:text?.slice(0,170),stop:last.stopReason}));
 assert.equal(delta,key==='validmeter'?1:0);assert.equal(result.toolCallId,'tc-'+key);assert.equal(call.toolCallId??call.id,result.toolCallId);assert.equal(!!result.isError,key.startsWith('bad'));if(key==='badjson')assert.ok(call.argumentsError);assert.equal(last.stopReason,'stop');
 if(key.startsWith('read'))assert.equal(text,({readat:'AT_MARKER',readplain:'PLAIN_MARKER',readspace:'WIDE_MARKER',readnormal:'ASCII_MARKER'})[key]);
 if(key.startsWith('bad'))assert.equal((await ask(id,'recovered')).at(-1).content[0].text,'echo:recovered');
 }
}
if(mode==='config'){
 const cfg=await api('models-config');console.log('config providers',Object.keys(cfg.providers));
 const p=cfg.providers.joint;p.models=p.models.filter(m=>!m.type);
 const other=[{id:'local-img',type:'image',api:'pi-image',cost:{input:1,output:2,cacheRead:0,cacheWrite:0}},{id:'local-dec',type:'classifier',api:'pi-decision',contextWindow:8192,cost:{input:3,output:4,cacheRead:0,cacheWrite:0}}];
 p.models.push(...other);p.classifierModelOverrides={dec:{name:'decision'}};p.imageModelOverrides={img:{name:'image'}};p.modelOverrides={echo:{name:'echo'}};
 await api('models-config',cfg,'PUT');const read=(await api('models-config')).providers.joint;assert.deepEqual(read.models.slice(-2),other);assert.deepEqual(read.imageModelOverrides,p.imageModelOverrides);assert.deepEqual(read.classifierModelOverrides,p.classifierModelOverrides);
 const models=await api('models'+q);console.log('default',models.defaultModel,'custom',models.modelList.filter(m=>m.provider==='joint'),'error?',!!models.modelError);assert.ok(models.modelList.some(m=>m.id==='echo'&&m.provider==='joint'));assert.ok(!models.modelList.some(m=>m.id.startsWith('local-img')||m.id.startsWith('local-dec')));
 console.log('PASS config seeded');
}
