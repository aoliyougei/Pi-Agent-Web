// Run next to pi111/api.mjs. The only gate is the initial EventSource response headers.
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {api,ask,cmd,cwd,detail,idle,make,web} from './api.mjs';
const mode=process.argv[2],behavior=process.argv[3];
assert(['early','ready'].includes(mode)&&['steer','followUp'].includes(behavior));
await api('cwd/validate',{cwd});const id=await make('joint',['read']);await cmd(id,'set_model',{provider:'phase2',modelId:'echo'});await ask(id,'admission-seed');
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await b.newPage({locale:'en-US',viewport:{width:1550,height:950}});page.setDefaultTimeout(12000);
const log=(step,data)=>console.log(Date.now(),step,JSON.stringify(data));
const hold=Promise.withResolvers(),release=Promise.withResolvers(),normal=Promise.withResolvers(),queued=Promise.withResolvers();
const order=[],errors=[];page.on('pageerror',e=>errors.push(e.name));
try{
  log('start',{id,mode,behavior});await page.addInitScript(({id,cwd})=>localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd})),{id,cwd});
  await page.goto(web.slice(0,-4)+'/?session='+id);await page.getByText('echo:admission-seed',{exact:true}).first().waitFor();await page.waitForTimeout(500);
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Fetch.enable',{patterns:[{urlPattern:`*/agent/${id}/events*`,requestStage:'Response'}]});
  cdp.on('Fetch.requestPaused',async e=>{log('SSE headers',e.responseStatusCode);hold.resolve();await release.promise;await cdp.send('Fetch.continueResponse',{requestId:e.requestId})});
  function kind(r){if(r.method()==='POST'&&r.url().includes('/agent/'+id)&&r.postDataJSON().type==='prompt')return r.postDataJSON().streamingBehavior??'normal'}
  page.on('request',r=>{const k=kind(r);if(k){order.push(k);log('POST',k)}});
  page.on('response',async r=>{const k=kind(r.request());if(k){const x=await r.json();log('HTTP',{k,status:r.status(),code:x.code,accepted:x.accepted});(k==='normal'?normal:queued).resolve(r.status())}});
  const input=page.locator('textarea:visible').last();await input.fill('slow-original');await input.press('Enter');await hold.promise;
  if(mode==='ready'){release.resolve();await normal.promise}
  await input.fill('slow-secondary');const button=page.locator(behavior==='steer'?'button[title^="Interrupt the current"]':'button[title^="Queue this message"]');log('action enabled',await button.isEnabled());await button.click();
  await queued.promise;log('release',{order});release.resolve();await normal.promise;await idle(id);await page.waitForTimeout(600);
  const msgs=(await detail(id)).context.messages;const sent=msgs.filter(m=>m.role==='user').slice(1).map(m=>JSON.stringify(m.content).includes('slow-original')?'first':'second');
  log('post',{sent,errors,originalRestored:await input.inputValue()==='slow-original',stop:await page.locator('button[title="Stop agent"]:visible').count()});
  assert.deepEqual(sent,['first','second'],'original must execute before later submission');assert.deepEqual(order,['normal',behavior]);console.log('PASS');
}finally{release.resolve();await b.close()}
