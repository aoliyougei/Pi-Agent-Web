import assert from 'node:assert/strict';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
const base='http://127.0.0.1:30141', cwd='/tmp/activity-project';
const probe=()=>fetch(`${base}/api/sessions/empty/analytics?cwd=${cwd}`);
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 for(const action of ['close','session','backend']){
  const p=await browser.newPage({locale:'en-US'});p.setDefaultTimeout(15000);
  await p.addInitScript(cwd=>localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({large:cwd})),cwd);
  const state=p.waitForResponse(r=>r.url().includes('/large/state'));
  await p.goto(base+'/?session=large');await state;
  const toggle=p.getByRole('button',{name:'Session info',exact:true});await toggle.click();
  const started=p.waitForRequest(r=>r.url().includes('/large/analytics'));
  await p.locator('.activity-nav button').nth(1).click();const req=await started;
  await p.waitForTimeout(55);const busy=await probe();console.log(action,'concurrent probe',busy.status);assert.equal(busy.status,429);
  const t=Date.now();
  if(action==='close')await toggle.click();
  if(action==='session')await p.getByText('Fixture empty',{exact:true}).first().click();
  if(action==='backend')await p.evaluate(()=>{document.cookie='pi-web-agent-backend=11111111-1111-4111-8111-111111111111; Path=/';window.dispatchEvent(new Event('focus'));});
  const res=await req.response();console.log(action,'response',res?.status(),req.failure()?.errorText);assert.equal(res,null);assert.ok(req.failure());
  let status;for(let i=0;i<30;i++){status=(await probe()).status;if(status===200)break;await p.waitForTimeout(20);}
  console.log(action,'slot',status,Date.now()-t,'ms');assert.equal(status,200);await p.close();
 }
}finally{await browser.close();}
