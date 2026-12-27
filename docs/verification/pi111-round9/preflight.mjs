// Reproduce the early browser fixture disconnect *before* admission, independently of active-run reconnect.
import assert from 'node:assert/strict';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
import {api,ask,cmd,ctl,cwd,detail,make,web} from './api.mjs';
await api('cwd/validate',{cwd});const id=await make();await ask(id,'ready');
const before=(await detail(id)).context.messages;
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try{
  const p=await b.newPage({locale:'en-US',viewport:{width:1500,height:965}});p.setDefaultTimeout(10000);
  await p.addInitScript(({id,cwd})=>localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd})),{id,cwd});
  await p.goto(web.slice(0,-4)+'/?session='+id);await p.getByText('echo:ready',{exact:true}).first().waitFor();
  const input=p.locator('textarea:visible').last();const stop=p.locator('button[title="Stop agent"]:visible');
  const prompts=async()=> (await ctl('trace')).filter(t=>t.type==='prompt'&&t.url.includes(id)).length;
  const n=await prompts();const cdp=await p.context().newCDPSession(p);
  await cdp.send('Fetch.enable',{patterns:[{urlPattern:`*/agent/${id}/events*`,requestStage:'Response'}]});
  const disconnected=Promise.withResolvers();let count=0;
  cdp.on('Fetch.requestPaused',async e=>{
    if(count++)return cdp.send('Fetch.continueResponse',{requestId:e.requestId});
    await cdp.send('Fetch.failRequest',{requestId:e.requestId,errorReason:'ConnectionClosed'});disconnected.resolve(e.responseStatusCode);
  });
  await input.fill('unsent');await input.press('Enter');assert.equal(await disconnected.promise,200);
  await p.getByText(/Failed to connect to the agent event stream/).first().waitFor();await stop.waitFor({state:'hidden'});
  const state=await cmd(id,'get_state');assert(!state.isPromptRunning&&!state.isStreaming);
  assert.equal(await input.inputValue(),'unsent');assert.deepEqual((await detail(id)).context.messages,before);assert.equal(await prompts(),n);
  console.log(JSON.stringify({id,preflight:'closed',additionalPosts:0,historyUnchanged:true,restored:true,alert:true,idle:true}));
  await cdp.send('Fetch.disable');await input.press('Enter');await p.getByText('echo:unsent',{exact:true}).first().waitFor();await stop.waitFor({state:'hidden'});assert.equal(await prompts(),n+1);
  console.log('PASS manual retry once');
}finally{await b.close()}
