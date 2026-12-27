// Disposable phase2 provider with slow replies, a one-shot overloaded error and agent_end injection.
import assert from 'node:assert/strict';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
import {api,ask,cmd,cwd,detail,idle,make,web} from './api.mjs';
const mode=process.argv[2];assert.ok(['queue','retry','injection'].includes(mode));
const timing=process.argv[3];let staleQueue=false;
const release=Promise.withResolvers();
await api('cwd/validate',{cwd});const id=await make('joint',['read']);
await cmd(id,'set_auto_compaction',{enabled:false});await cmd(id,'set_model',{provider:'phase2',modelId:'echo'});
await ask(id,'stage-seed');await cmd(id,'set_auto_retry',{enabled:true});
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({locale:'en-US',viewport:{width:1550,height:950}});page.setDefaultTimeout(13000);
const errors=[];page.on('pageerror',e=>errors.push(e.name));
const input=page.locator('textarea:visible').last();const send=async text=>{await input.fill(text);await input.press('Enter')};
const text=t=>page.getByText(t,{exact:true}).first();const stop=page.locator('button[title="Stop agent"]:visible');
const snapshot=async label=>{const s=await cmd(id,'get_state');console.log(label,JSON.stringify({at:Date.now(),stop:await stop.count(),streaming:s.isStreaming,pending:s.isPromptRunning,compact:s.isCompacting,events:await page.evaluate(()=>window.stages),errors}))};
try {
 await page.addInitScript(({id,cwd})=>{
  localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd}));window.stages=[];
  window.EventSource=class extends EventSource{constructor(url,...rest){super(url,...rest);if(!String(url).includes('/agent/'+id+'/events'))return;
   this.addEventListener('message',m=>{const e=JSON.parse(m.data);if(!e.type.startsWith('message_'))window.stages.push([Date.now(),e.type,m.lastEventId,e.success,e.steering?.length,e.followUp?.length])});
  }};
 },{id,cwd});
 await page.goto(web.slice(0,-4)+'/?session='+id);await text('echo:stage-seed').waitFor();
 const expected=mode==='queue'?['slow-first','slow-steer','slow-follow']:mode==='retry'?['retry-probe']:['trigger-injection','slow-injected'];
 await send(expected[0]);await stop.waitFor();
 if(mode==='queue'){
  for(const [i,behavior] of ['steer','followUp'].entries()){
   const sent=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/agent/'+id)&&r.request().postDataJSON().streamingBehavior===behavior);
   await input.fill(expected[i+1]);await page.locator(i?'button[title^="Queue this message"]':'button[title^="Interrupt the current"]').click();assert.equal((await sent).status(),200);
  }
  await page.waitForFunction(()=>window.stages.some(x=>x[1]==='queue_update'&&x[4]&&x[5]));
  await snapshot('queued');
  if(!timing){await page.reload();await stop.waitFor();await text('slow-follow').waitFor();await snapshot('reload')}
  else {
   const captured=Promise.withResolvers();
   const cdp=await page.context().newCDPSession(page);
   await cdp.send('Fetch.enable',{patterns:[{urlPattern:`*/sessions/${id}/state*`,requestStage:'Response'}]});
   cdp.on('Fetch.requestPaused',async({requestId,responseStatusCode})=>{
    const {body,base64Encoded}=await cdp.send('Fetch.getResponseBody',{requestId});
    const x=JSON.parse(base64Encoded?Buffer.from(body,'base64').toString():body);
    captured.resolve({status:responseStatusCode,steer:x.state.queuedMessages.steering.length,follow:x.state.queuedMessages.followUp.length});
    await release.promise;await cdp.send('Fetch.continueResponse',{requestId});
   });
   const response=page.waitForResponse(r=>r.url().includes('/sessions/'+id+'/state'));
   await page.reload();const old=await captured.promise;console.log(Date.now(),'captured',id,old);
   assert.deepEqual(old,{status:200,steer:1,follow:1});
   const label=page.getByText(/^Queued · [12]$/i);
   const report=async name=>{const q=(await cmd(id,'get_state')).queuedMessages;console.log(Date.now(),name,'server',q.steering.length,q.followUp.length,'visible',await label.allInnerTexts())};
   if(timing==='late'){
    await page.waitForFunction(()=>window.stages.some(x=>x[1]==='prompt_done'));
    await stop.waitFor({state:'hidden'});await idle(id);await page.waitForTimeout(450);await report('before');assert.equal(await label.count(),0);
   }
   release.resolve();await (await response).finished();console.log(Date.now(),'delivered',timing);
   if(timing==='early')await label.waitFor();
   await page.waitForFunction(()=>window.stages.some(x=>x[1]==='prompt_done'));await idle(id);await page.waitForTimeout(700);
   await report('post');await snapshot('post');staleQueue=await label.count()>0;
   await page.reload();await text('echo:slow-follow').waitFor();await page.waitForTimeout(400);await report('reloaded');assert.equal(await label.count(),0);
  }
 }else if(mode==='retry'){
  await page.getByText(/Retrying \(1\//).first().waitFor();await snapshot('retrying');
 }else{
  await page.waitForFunction(()=>window.stages.filter(x=>x[1]==='agent_start').length===2);await snapshot('injected');assert.equal(await stop.count(),1);
 }
 await text('echo:'+expected.at(-1)).waitFor();await idle(id);await stop.waitFor({state:'hidden'});await snapshot('settled');
 const stages=await page.evaluate(()=>window.stages);if(mode==='retry')assert.ok(stages.some(x=>x[1]==='auto_retry_end'&&x[3]));
 const messages=(await detail(id)).context.messages;const replies=messages.filter(m=>m.role==='assistant').flatMap(m=>m.content.map(c=>c.text)).filter(t=>expected.some(v=>t==='echo:'+v));assert.deepEqual(replies,expected.map(t=>'echo:'+t));
 await send('stage-next');await text('echo:stage-next').waitFor();await idle(id);await stop.waitFor({state:'hidden'});assert.deepEqual(errors,[]);console.log('ordered replies',replies.length,'idle and continuation',id);assert.equal(staleQueue,false,'settled queue must stay empty');console.log('PASS',mode,id);
} catch(e){await snapshot('failure');throw e}finally{release.resolve();await browser.close()}
