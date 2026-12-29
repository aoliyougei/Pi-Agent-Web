// Isolated Chromium peer beside pi111/api.mjs. Run each case with an outer timeout.
import assert from 'node:assert/strict';
import { chromium } from '/tmp/web-browser/node_modules/playwright/index.mjs';
import { api, ask, cmd, ctl, cwd, detail, idle, make, wait, web } from './api.mjs';
const [mode, behavior] = process.argv.slice(2);
assert(['sse','post','remote','switch'].includes(mode));
assert(['steer','followUp'].includes(behavior));
await api('cwd/validate',{cwd});
async function seed(name) {
  const id = await make('joint',['read']);
  await ask(id,name);
  await cmd(id,'set_session_name',{name:`${name}-${id}`});
  return id;
}
const peer = mode === 'switch' ? await seed('peer') : null;
const id = await seed('home');
const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page = await browser.newPage({locale:'en-US',viewport:{width:1600,height:980}});
page.setDefaultTimeout(12000);
const log = (step,fields) => console.log(JSON.stringify({at:Date.now(),mode,behavior,step,...fields}));
const input = page.locator('textarea:visible').last();
const steer = page.locator('button[title^="Interrupt the current"]');
const follow = page.locator('button[title^="Queue this message"]');
const stop = page.locator('button[title="Stop agent"]:visible');
const order=[], results=[], errors=[];
const held=Promise.withResolvers(), release=Promise.withResolvers();
function kind(req) {
  if (req.method()!=='POST'||new URL(req.url()).pathname!=='/api/agent/'+id) return;
  const p=req.postDataJSON();
  if(p.type==='prompt') return p.streamingBehavior??'normal';
}
page.on('pageerror',e=>errors.push(e.name));
page.on('request',req=>{const k=kind(req);if(k){order.push(k);log('POST',{k})}});
page.on('response',res=>{const k=kind(res.request());if(k){results.push(res.status());log('HTTP',{k,status:res.status()})}});
const modelCalls=async()=> (await ctl('meter')).received.length;
const waiting=()=>wait(async()=> (await ctl('gate-state')).waiting>0);
const expected=mode==='remote'?[]:['normal'];
const baseline=await modelCalls();
async function checkGuard() {
  await input.fill('second');
  await steer.waitFor(); await follow.waitFor();
  assert(await steer.isDisabled());assert(await follow.isDisabled());
  // Native disabled clicks must not be auto-retried by Playwright after release.
  for(const button of [steer,follow])await button.evaluate(b=>b.click());
  await input.press('Enter');
  assert.equal(await input.inputValue(),'second');
  assert.deepEqual(order,mode==='sse'?[]:['normal']);
  assert.deepEqual(results,[]);
  log('guarded',{order,disabled:true,retained:true,calls:await modelCalls()-baseline});
}
try {
  log('start',{id,peer,browser:browser.version()});
  await page.addInitScript(({id,cwd,peer})=>localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd,[peer]:cwd})),{id,cwd,peer});
  await ctl('gate',true);
  if(mode==='remote') {await cmd(id,'prompt',{message:'first'});await waiting()}
  await page.goto(web.slice(0,-4)+'/?session='+id);
  await page.getByText('echo:home',{exact:true}).first().waitFor();
  if(mode==='sse') {
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Fetch.enable',{patterns:[{urlPattern:`*/agent/${id}/events*`,requestStage:'Response'}]});
    cdp.on('Fetch.requestPaused',async e=>{held.resolve(e.responseStatusCode);await release.promise;await cdp.send('Fetch.continueResponse',{requestId:e.requestId})});
  } else if(mode!=='remote') {
    await page.route('**/api/agent/'+id+'*',async route=>{
      if(kind(route.request())!=='normal')return route.continue();
      const res=await route.fetch(); held.resolve(res.status());await release.promise;
      await route.fulfill({response:res});
    });
  }
  if(mode!=='remote') {
    await input.fill('first'); await input.press('Enter');
    assert.equal(await held.promise,200);
    if(mode!=='sse')await waiting();
    await checkGuard();
    if(peer) {
      await page.locator(`[title="peer-${peer}"]`).click();
      await page.getByText('echo:peer',{exact:true}).first().waitFor();
      assert.equal(await input.inputValue(),'');assert.equal(await stop.count(),0);
      await input.fill('other');await input.press('Enter');
      await wait(async()=> (await ctl('gate-state')).waiting===2);
      await input.fill('peer-draft'); await wait(()=>follow.isEnabled());
      await page.locator(`[title="home-${id}"]`).click();
      await page.getByText('echo:home',{exact:true}).first().waitFor();await steer.waitFor();
      assert.equal(await input.inputValue(),'second');await checkGuard();
    }
    release.resolve();await wait(()=>results.length===1);await waiting();
  } else await input.fill('second');
  const action=behavior==='steer'?steer:follow;
  await action.waitFor();await wait(()=>action.isEnabled());
  assert.equal(await input.inputValue(),'second');assert.deepEqual(order,expected);
  if(mode==='post'&&behavior==='steer')await input.press('Enter');else await action.click();
  await wait(()=>results.length===expected.length+1);
  assert.deepEqual(order,[...expected,behavior]);assert(results.every(x=>x===200));
  const queue=(await cmd(id,'get_state')).queuedMessages;
  assert.equal(queue[behavior==='steer'?'steering':'followUp'].length,1);
  await ctl('release',true);await idle(id);await stop.waitFor({state:'hidden'});
  if(peer)await idle(peer);
  const messages=(await detail(id)).context.messages;
  const sent=messages.filter(m=>m.role==='user').slice(1).map(m=>typeof m.content==='string'?m.content:m.content[0].text);
  const replies=messages.filter(m=>m.role==='assistant').slice(1).map(m=>m.content.find(c=>c.type==='text').text);
  const calls=await modelCalls()-baseline;
  assert.deepEqual(sent,['first','second']);assert.deepEqual(replies,['echo:first','echo:second']);
  assert.equal(calls,peer?3:2); assert.deepEqual(errors,[]);
  const postTimes=(await ctl('trace')).filter(t=>t.url.includes(id)&&t.type==='prompt').map(t=>t.at);
  assert.equal(postTimes.length,3); // seed + ordinary + queued
  log('PASS',{id,peer,order,postTimes,results,calls,history:sent.length,answers:replies.length,stop:await stop.count(),errors});
} finally {release.resolve();await ctl('release',true);await browser.close()}
