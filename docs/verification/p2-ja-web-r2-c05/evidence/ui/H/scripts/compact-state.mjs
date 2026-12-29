// Hold only the real mount response during a gated manual compaction.
import {api,cmd,ask,ctl,idle,make,web,cwd,wait,detail} from './api.mjs';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const mode=process.argv[2];assert.ok(['early','late'].includes(mode));
await api('cwd/validate',{cwd});const id=await make('joint',['read']);await cmd(id,'set_auto_compaction',{enabled:false});
for(let j=0;j<4;j++)await ask(id,'warm-'+j);
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({locale:'en-US',viewport:{width:1500,height:920}});page.setDefaultTimeout(12000);
const button=name=>page.getByRole('button',{name,exact:true});const start=button('Compact context'),stop=button('Stop compaction');
const log=(label,data)=>console.log(Date.now(),label,JSON.stringify(data));const gate=Promise.withResolvers(),captured=Promise.withResolvers();const errors=[];page.on('pageerror',e=>errors.push(e.name));
async function status(label){const s=await cmd(id,'get_state');const d={compact:s.isCompacting,streaming:s.isStreaming,pending:s.isPromptRunning,stop:await stop.count(),start:await start.count(),trace:await page.evaluate(()=>window.trace),errors};log(label,d);return d}
try{
 await page.addInitScript(({id,cwd})=>{
   localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd}));window.trace=[];
   window.EventSource=class extends EventSource{constructor(url,...args){super(url,...args);if(!String(url).includes('/agent/'+id+'/events'))return;this.addEventListener('message',e=>{const x=JSON.parse(e.data);window.trace.push([Date.now(),x.type,e.lastEventId,x.aborted,!!x.errorMessage])})}};
 },{id,cwd});log('start',{id,mode});await page.goto(web.slice(0,-4)+'/?session='+id);await start.waitFor();await ctl('gate',true);await start.click();await wait(async()=> (await ctl('gate-state')).waiting>0);assert.equal((await cmd(id,'get_state')).isCompacting,true);
 const cdp=await page.context().newCDPSession(page);await cdp.send('Fetch.enable',{patterns:[{urlPattern:`*/sessions/${id}/state*`,requestStage:'Response'}]});
 cdp.on('Fetch.requestPaused',async({requestId,responseStatusCode})=>{
  const {body,base64Encoded}=await cdp.send('Fetch.getResponseBody',{requestId});const x=JSON.parse(base64Encoded?Buffer.from(body,'base64').toString():body);
  captured.resolve({status:responseStatusCode,running:x.running,compact:x.state?.isCompacting,streaming:x.state?.isStreaming,pending:x.state?.isPromptRunning});await gate.promise;await cdp.send('Fetch.continueResponse',{requestId});
 });
 const response=page.waitForResponse(r=>r.url().includes('/sessions/'+id+'/state'));await page.reload();const old=await captured.promise;log('captured',old);assert.ok(old.status===200&&old.compact);
 const deliver=async()=>{gate.resolve();await (await response).finished();log('delivered',mode)};
 if(mode==='early'){await deliver();await stop.waitFor()}
 await page.waitForFunction(()=>window.trace.some(x=>x[1]==='connected'));await ctl('release',true);await idle(id);
 await page.waitForFunction(()=>window.trace.some(x=>x[1]==='compaction_end'&&!x[3]&&!x[4]));await start.waitFor();await status('ended');
 if(mode==='late')await deliver();await page.waitForTimeout(700);const post=await status('post');
 if(post.stop){await page.waitForTimeout(16000);await status('after16s');await page.reload();await start.waitFor();await status('reloaded')}
 const input=page.locator('textarea:visible').last();await input.fill('after-check');await input.press('Enter');await page.getByText('echo:after-check',{exact:true}).first().waitFor();await idle(id);assert.equal((await detail(id)).context.messages.at(-1).role,'assistant');log('continuation',true);
 assert.deepEqual(errors,[]);assert.equal(post.compact,false);assert.equal(post.stop,0,'settled compaction must not reactivate');assert.equal(post.start,1);console.log('PASS',mode);
}finally{gate.resolve();await ctl('release',true);await browser.close()}
