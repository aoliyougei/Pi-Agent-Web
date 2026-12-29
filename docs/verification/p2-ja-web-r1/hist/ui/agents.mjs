import {api,cmd,ask,ctl,idle,make,detail,tools,web,cwd,wait} from './api.mjs';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const legacy=process.argv[2]==='legacy';await api('cwd/validate',{cwd});
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({locale:'en-US',viewport:{width:1550,height:940}});page.setDefaultTimeout(8000);
const id=await make('joint',['read']);const initial=await tools(id);console.log('initial',id,initial,await api('subagents/settings'));
await cmd(id,'set_auto_compaction',{enabled:false});await ask(id,'agent-start');
await page.addInitScript(({id,cwd})=>localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd})),{id,cwd});
const url=web.slice(0,-4)+'/?session='+id;
const open=async()=>{await page.goto(url);await page.getByText('echo:agent-start',{exact:true}).first().waitFor()};
const button=name=>page.getByRole('button',{name,exact:true});
const send=async text=>{const input=page.locator('textarea:visible').last();await input.fill(text);await input.press('Enter')};
const toggle=async enabled=>{const result=await page.evaluate(async enabled=>{const r=await fetch('/api/subagents/settings',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({enabled})});return [r.status,(await r.json()).enabled]},enabled);assert.deepEqual(result,[200,enabled]);console.log('browser API toggle',result)};
const reserved=['Agent','get_subagent_result','steer_subagent'];
async function check(sid,on){const t=await tools(sid);console.log('reserved',sid,t.filter(x=>reserved.includes(x)),'legacy marker',t.includes('legacy_marker'));for(const n of reserved)assert.equal(t.includes(n),on||legacy&&n==='Agent');assert.equal(t.includes('legacy_marker'),legacy&&!on)}
try{
 await open();await button('Settings').click();await page.locator('.settings-section-tab').first().waitFor();console.log('settings tabs',await page.locator('.settings-section-tab').allInnerTexts());await open();
 await check(id,false);await toggle(true);await cmd(id,'reload');await check(id,true);await check(await make('joint',['read']),true);assert.deepEqual(await tools(await make()),[]);
 console.log('restarted',await ctl('restart',true));await api('cwd/validate',{cwd});await check(id,true);await open();
 await ctl('child',true);const posted=page.waitForRequest(r=>r.method()==='POST'&&r.url().includes('/api/agent/')&&r.postDataJSON()?.type==='prompt');await send('delegate');await posted;
 await wait(async()=>(await ctl('gate-state')).waiting>0);console.log('child in flight',await ctl('gate-state'));await toggle(false);await ctl('release',true);await idle(id);
 const messages=(await detail(id)).context.messages;const result=messages.findLast(m=>m.role==='toolResult');console.log('toolResult',result?.isError,result?.details?.sessionId,result?.content[0].text.slice(0,90));assert.equal(result.isError,false);
 const child=result.details.sessionId;const run=(await api('subagents/'+child)).run;console.log('child',run.status,run.parentSessionId);assert.equal(run.status,'completed');assert.equal(run.parentSessionId,id);
 await page.reload();await button('Agents').waitFor();await button('Agents').click();await page.getByText('r2 child',{exact:true}).first().waitFor();console.log('PASS child displayed in switcher');
 const stale=(await ask(id,'delegate')).findLast(m=>m.role==='toolResult');console.log('stale',stale.isError,stale.content[0].text.slice(0,100));assert.ok(stale.isError);assert.match(stale.content[0].text,/disabled/);
 await cmd(id,'reload');await check(id,false);assert.equal((await api('subagents/'+child)).run.status,'completed');console.log('PASS disable reload, existing child readable');
} catch(e){console.log('last UI',(await page.locator('body').innerText()).slice(-440));throw e}finally{await ctl('release',true);await api('subagents/settings',{enabled:false},'PUT');await browser.close()}
