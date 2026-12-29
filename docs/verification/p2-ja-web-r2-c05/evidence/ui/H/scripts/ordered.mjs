// Run beside api.mjs on the isolated Chromium peer. Delay one real response, never synthesize it.
import assert from 'node:assert/strict';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
import {api,ask,cmd,ctl,cwd,detail,idle,make,wait,web} from './api.mjs';
const mode=process.argv[2];
assert.ok(['button','slash','empty-compact','empty-queue','poll','agent-end','recall','partial'].includes(mode));
await api('cwd/validate',{cwd});
const id=await make('joint',['read']);
await cmd(id,'set_auto_compaction',{enabled:false});
for(let i=0;i<4;i++)await ask(id,'warm-'+i);
if(mode==='partial')await cmd(id,'set_model',{provider:'phase2',modelId:'echo'});
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({locale:'en-US',viewport:{width:1550,height:950}});
page.setDefaultTimeout(11000);
const errors=[];page.on('pageerror',e=>errors.push(e.name));
const log=(tag,x)=>console.log(Date.now(),tag,JSON.stringify(x));
const button=name=>page.getByRole('button',{name,exact:true});
const compact=button('Compact context'),abort=button('Stop compaction');
const input=page.locator('textarea:visible').last();
const stop=page.locator('button[title="Stop agent"]:visible');
const label=page.getByText(/^Queued · \d+$/i);
const send=async v=>{await input.fill(v);await input.press('Enter')};
const enqueue=async(v,steer=false)=>{await input.fill(v);await page.locator(steer?'button[title^="Interrupt the current"]':'button[title^="Queue this message"]').click()};
const gated=async()=>{await ctl('gate',true)};
const release=async()=>ctl('release',true);
const waiting=()=>wait(async()=>(await ctl('gate-state')).waiting>0);
const state=()=>cmd(id,'get_state');
const trace=()=>page.evaluate(()=>window.ev);
const event=(type,count=1)=>page.waitForFunction(([t,n])=>window.ev.filter(e=>e[1]===t).length>=n,[type,count]);
const captured=Promise.withResolvers(),gate=Promise.withResolvers(),finished=Promise.withResolvers();
async function hold(kind){
  let used=false;
  await page.route('**/api/'+(kind==='state'?'sessions/'+id+'/state*':'agent/'+id+'*'),async r=>{
    const req=r.request();
    if(used||new URL(req.url()).pathname!==(kind==='state'?'/api/sessions/'+id+'/state':'/api/agent/'+id))return r.continue();
    if(['state','read'].includes(kind)?req.method()!=='GET':req.method()!=='POST'||req.postDataJSON().type!==kind)return r.continue();
    used=true;const res=await r.fetch();const data=await res.json(),s=data.state;
    const info={kind,status:res.status(),compact:s?.isCompacting,stream:s?.isStreaming,q:s?[s.queuedMessages?.steering.length,s.queuedMessages?.followUp.length]:undefined,cancelled:data.data?.cancelled};
    log('captured',info);captured.resolve(info);await gate.promise;await r.fulfill({response:res});finished.resolve();
  });
}
const old=async()=>{const x=await captured.promise;assert.equal(x.status,200);return x};
async function deliver(){gate.resolve();await finished.promise;log('delivered',mode);await page.waitForTimeout(360)}
async function queued(n){
  if(n)await label.waitFor();else await label.waitFor({state:'hidden'});
  const q=(await state()).queuedMessages,visible=await label.allInnerTexts();
  log('queue',{steer:q.steering.length,follow:q.followUp.length,visible});
  assert.equal(q.steering.length+q.followUp.length,n);assert.deepEqual(visible.map(x=>Number(x.split('·')[1])),n?[n]:[]);
}
try{
  await page.addInitScript(({id,cwd})=>{
    localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd}));window.ev=[];
    window.EventSource=class extends EventSource{constructor(url,...args){super(url,...args);if(String(url).includes('/agent/'+id+'/events'))this.addEventListener('message',m=>{const e=JSON.parse(m.data);if(!e.type.startsWith('message_'))window.ev.push([Date.now(),e.type,m.lastEventId,e.aborted,e.steering?.length,e.followUp?.length])})}};
  },{id,cwd});log('start',{mode,id});
  const empty=mode.startsWith('empty-');if(empty)await hold('state');
  await page.goto(web.slice(0,-4)+'/?session='+id);await compact.waitFor();
  if(empty){const x=await old();assert.equal(x.compact,false);assert.deepEqual(x.q,[0,0])}
  else await page.waitForTimeout(350);
  if(['button','slash','empty-compact'].includes(mode)){
    // An idle mount need not open SSE. Use the real post-prompt grace connection.
    await send('open-channel');await event('prompt_done');await compact.waitFor();
    if(!empty){
      await hold('compact');await gated();
      if(mode==='slash')await send('/compact');else await compact.click();
      await waiting();await abort.click();await event('compaction_end');assert.equal((await old()).cancelled,true);
      await compact.waitFor();await release();await idle(id);
    }
    await gated();await compact.click();await waiting();await event('compaction_start',empty?1:2);await abort.waitFor();
    assert.equal((await state()).isCompacting,true);await deliver();
    const post={rpc:(await state()).isCompacting,stop:await abort.count(),start:await compact.count()};log('post',post);
    assert.deepEqual(post,{rpc:true,stop:1,start:0});await release();await idle(id);await event('compaction_end',empty?1:2);await compact.waitFor();
    assert.deepEqual((await trace()).filter(e=>e[1]==='compaction_end').map(e=>e[3]),empty?[false]:[true,false]);
  }else{
    if(mode==='agent-end'){
      await gated();await send('before');await waiting();await hold('read');await release();await event('agent_end');await event('prompt_done');
      const x=await old();assert.deepEqual(x.q,[0,0]);await stop.waitFor({state:'hidden'});
    }
    if(mode!=='partial')await gated();
    await send('slow-first');await stop.waitFor();if(mode!=='partial')await waiting();
    if(mode==='poll'){await hold('read');const x=await old();assert.deepEqual(x.q,[0,0]);assert.equal(x.stream,true)}
    if(mode==='partial'){
      await enqueue('slow-steer',true);await queued(1);await enqueue('slow-follow');await queued(2);await hold('state');await page.reload();
      assert.deepEqual((await old()).q,[1,1]);await event('queue_update');await queued(1);
    }else{
      if(mode==='recall'){
        await enqueue('removed');await queued(1);await hold('clear_queue');await button('Recall to input').click();await old();await queued(0);
      }
      await enqueue('slow-follow');await queued(1);
    }
    await deliver();await queued(1);assert.equal(await stop.count(),1);
    if(mode==='recall')assert.ok((await input.inputValue()).includes('removed'));
    await release();await idle(id);await stop.waitFor({state:'hidden'});await queued(0);
    const messages=(await detail(id)).context.messages.filter(m=>m.role==='assistant').flatMap(m=>m.content.map(c=>c.text));
    assert.equal(messages.filter(x=>x==='echo:slow-follow').length,1);assert.ok(!messages.includes('echo:removed'));
  }
  log('settled',await trace());await send('next');await page.getByText('echo:next',{exact:true}).first().waitFor();await idle(id);assert.deepEqual(errors,[]);log('PASS',{mode,id,errors});
} catch(e){log('failure',{events:await trace(),errors});throw e}finally{gate.resolve();await release();await browser.close()}
