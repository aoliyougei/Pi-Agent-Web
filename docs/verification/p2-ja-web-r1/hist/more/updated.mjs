import {api,ctl,make,cmd,cwd,web,detail,stats,q} from './api.mjs';
import assert from 'node:assert/strict';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
const [mode,id]=process.argv.slice(2);
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({locale:'en-US',viewport:{width:1600,height:950}});page.setDefaultTimeout(8000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const button=name=>page.getByRole('button',{name,exact:true});
await page.addInitScript(({id,cwd})=>{
 localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd}));
 const Native=EventSource;window.ev=[];window.EventSource=class extends Native{constructor(...a){super(...a);this.addEventListener('message',e=>{const m=JSON.parse(e.data);const d=m.assistantMessageEvent;window.ev.push([e.lastEventId,d?.type??m.type,!!d?.toolCall?.argumentsError,m.message?.isError,m.message?.toolCallId]);})}};
},{id,cwd});
const go=async()=>{await page.goto(web.slice(0,-4)+'/?session='+id);await page.locator('textarea:visible').last().waitFor()};
const expand=async()=>{for(const el of await page.getByText(/^Process details/).all()){if(await el.isVisible())await el.click()}};
const body=()=>page.locator('body').innerText();
const send=async msg=>{let input=page.locator('textarea:visible').last();await input.fill(msg);await input.press('Enter')};
try{
 await go();
 if(mode==='config'){
 const before=(await api('models-config')).providers.joint;
 await button('Settings').click();await button('Models').first().click();
 await page.getByText('joint',{exact:true}).first().click();
 await page.getByPlaceholder('https://api.example.com/v1').fill('http://127.0.0.1:8083/v1/');
 await page.locator('.models-sidebar-indented-item').filter({hasText:/^echo\s*Chat$/}).first().click();
 await page.getByPlaceholder('Display name').fill('Test Echo');
 await button('Save').click();await button('Saved').waitFor();
 const after=(await api('models-config')).providers.joint;
 assert.equal(after.models[0].name,'Test Echo');assert.equal(after.baseUrl,'http://127.0.0.1:8083/v1/');
 for(const k of ['imageModelOverrides','classifierModelOverrides','modelOverrides'])assert.deepEqual(after[k],before[k]);
 assert.deepEqual(after.models.slice(1),before.models.slice(1));console.log('PASS real PUT',after.models.map(m=>m.id),'all overrides and costs unchanged');
 const cfg=await api('models-config');cfg.providers.joint={...before,apiKey:'JOINT_LOCAL_KEY'};await api('models-config',cfg,'PUT');
 }
 if(mode==='billing'){
 await page.getByText('echo:badnum',{exact:true}).first().waitFor();await send('bill');
 await page.waitForFunction(()=>window.ev.some(x=>x[1]==='prompt_done'));await page.waitForFunction(()=>document.body.innerText.includes('$2.11'));
 for(const stage of ['live','reload']){if(stage==='reload'){await page.reload();await page.getByText('echo:badnum',{exact:true}).first().waitFor()}
 const text=await body();assert.match(text,/Provider-reported cost: \$0\.0000/);assert.match(text,/Provider-reported cost: \$1\.0000/);assert.match(text,/Estimated cost: \$0\.0140/);
 const label=await page.locator('button[title*="includes estimates"]').first().getAttribute('title');console.log(stage,label,await stats(id));assert.ok(label.includes('$2.1060'));}
 }
 if(mode==='tools'){
 await page.getByText('echo:ASCII_MARKER',{exact:true}).first().waitFor();const n=(await ctl('meter')).executions;
 for(const msg of ['badjson','badschema','continue']){const done=await page.evaluate(()=>window.ev.filter(x=>x[1]==='prompt_done').length);await send(msg);await page.waitForFunction(n=>window.ev.filter(x=>x[1]==='prompt_done').length>n,done)}
 assert.equal((await ctl('meter')).executions,n);const events=await page.evaluate(()=>window.ev.filter(x=>x[1]==='toolcall_end'||x[3]||x[1]==='prompt_done'));console.log('SSE',JSON.stringify(events));
 for(const stage of ['live','reload']){if(stage==='reload')await page.reload();await page.getByText('echo:continue',{exact:true}).first().waitFor();await expand();const text=await body();assert.ok(text.includes('<script>bad</script>'));assert.ok(text.includes('expected integer'));assert.equal(await page.locator('script').filter({hasText:/^bad$/}).count(),0);console.log('PASS',stage,'escaped diagnostics + schema, continuation, executed=0')}
 }
 if(mode==='abort'){
 await page.getByText('echo:after cancel',{exact:true}).first().waitFor();await ctl('gate',true);
 try{const responses=[];page.on('response',r=>{if(r.request().method()==='POST'&&r.url().includes('/api/agent/'))responses.push([r.request().postDataJSON().type,r.status()])});await button('Compact context').click();
 for(let i=0;i<80&&!(await ctl('gate-state')).waiting;i++)await page.waitForTimeout(100);
 assert.ok((await ctl('gate-state')).waiting);await button('Stop compaction').click();await button('Compact context').waitFor();await page.waitForTimeout(350);
 console.log('abort responses',responses,'text',(await body()).split('\n').slice(-16),'events',await page.evaluate(()=>window.ev.filter(e=>e[1].includes('compact'))));
 }finally{await ctl('release',true)}
 await send('continued-after-abort');await page.getByText('echo:continued-after-abort',{exact:true}).first().waitFor();console.log('PASS continuation');
 }
 if(mode==='paths'){
 await page.getByText('echo:ASCII_MARKER',{exact:true}).first().waitFor();const input=page.locator('textarea:visible').last();
 for(const path of ['@types/a.ts','会議　メモ.md','会議 メモ.md']){
 await input.fill('@'+(path.includes('会')?'会':'a.ts'));await page.locator('button').filter({hasText:new RegExp('^'+path.replace('.', '\\.')+'$')}).last().click();const value=await input.inputValue();console.log('insert',JSON.stringify(value));assert.equal(value,path.includes('会')?'"'+path+'" ':path+' ');await input.fill('')}
 }
 assert.deepEqual(errors,[]);
} catch(e){console.log('debug',errors,(await body()).split('\n').filter(l=>!l.includes('API Key')).slice(-32).join(' ').slice(-550));throw e}finally{await browser.close()}
