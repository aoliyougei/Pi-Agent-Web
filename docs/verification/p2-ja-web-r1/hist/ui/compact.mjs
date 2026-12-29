import {api,cmd,ask,ctl,idle,f,web,cwd,q,wait} from './api.mjs';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const id=f.cancel.id;
await api('cwd/validate',{cwd});await cmd(id,'set_auto_compaction',{enabled:false});
const count=async()=> (await ctl('snapshot?name=cancel')).content.trim().split('\n').map(JSON.parse).filter(x=>x.type==='compaction').length;
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({locale:'en-US',viewport:{width:1500,height:920}});page.setDefaultTimeout(9000);
await page.addInitScript(({id,cwd})=>localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd})),{id,cwd});
const url=web.slice(0,-4)+'/?session='+id;
const button=name=>page.getByRole('button',{name,exact:true});
const input=page.locator('textarea:visible').last();
const send=async text=>{await input.fill(text);await input.press('Enter')};
const trigger=async text=>{if(text)await send(text);else await button('Compact context').click()};
const result=type=>page.waitForResponse(r=>r.url().endsWith('/api/agent/'+id)&&r.request().method()==='POST'&&r.request().postDataJSON().type===type);
const status=async r=>{const d=await r.json();return [r.status(),d.data,d.code]};
const events=[];const ac=new AbortController();const s=await fetch(web+'/agent/'+id+'/events'+q,{signal:ac.signal});
const witness=(async()=>{let buf='';for await(const c of s.body){buf+=Buffer.from(c).toString();const lines=buf.split('\n');buf=lines.pop();for(const l of lines)if(l.startsWith('data: ')){const e=JSON.parse(l.slice(6));if(e.type.startsWith('compaction'))events.push([e.type,e.aborted,e.reason]);}}})().catch(()=>{});
try{
 for(const [n,text] of ['', '/compact','/compact keep details',''].entries()){
  const reload=n===3;
  await page.goto(url);await button('Compact context').waitFor();const before=await count();const pos=events.length;
  await ctl('gate',true);const pending=reload?null:result('compact');await trigger(text);
  await wait(async()=>(await ctl('gate-state')).waiting>0);assert.equal((await cmd(id,'get_state')).isCompacting,true);
  if(reload)await page.reload();await button('Stop compaction').waitFor();const abort=result('abort_compaction');await button('Stop compaction').click();
  const aa=await status(await abort);assert.equal(aa[0],200);assert.equal(aa[1],null);
  if(pending){const r=await pending;const [code,data]=await status(r);console.log('compact',text||'button',code,data);assert.equal(code,200);assert.deepEqual(data,{cancelled:true});assert.equal(r.request().postDataJSON().customInstructions,n===2?'keep details':undefined)}
  await ctl('release',true);await idle(id);await button('Compact context').waitFor();await wait(()=>events.length>=pos+2);const pair=events.slice(pos);
  assert.equal(pair[1][0],'compaction_end');assert.equal(pair[1][1],true);assert.equal(await count(),before);
  const body=await page.locator('body').innerText();assert.doesNotMatch(body,/Internal error|Compacted context|Command completed|tokens \(.* saved\)|Compaction cancelled/);
  console.log('PASS cancel',n,'reload',reload,'abort',aa.slice(0,2),'records',before,await count(),pair);
 }
 await ctl('fail',true);const fail=result('compact');await trigger('');const [code,,error]=await status(await fail);console.log('real failure',code,error);assert.equal(code,500);await page.getByText('Internal error',{exact:true}).first().waitFor();
 for(const [n,text] of ['','/compact','/compact retain'].entries()){
   for(let j=0;j<3;j++)await ask(id,`warmup-${n}-${j}`);
   await page.reload();await button('Compact context').waitFor();const before=await count();const pending=result('compact');await trigger(text);const [code,data]=await status(await pending);assert.equal(code,200);assert.ok(!data.cancelled);await wait(async()=>await count()===before+1);await button('Compact context').waitFor();if(text)await page.getByText('Compacted context',{exact:true}).first().waitFor();console.log('PASS normal',text||'button','records',before,await count());
 }
 await send('r2-continue');await page.getByText('echo:r2-continue',{exact:true}).first().waitFor();console.log('PASS continuation');
}finally{await ctl('release',true);ac.abort();await witness;await browser.close()}
