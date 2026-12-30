import assert from 'node:assert/strict';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
const base='http://127.0.0.1:30141', cwd='/tmp/activity-project';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
// Reuse C2 fixtures, including the literal echo reply. Legacy simulation is not real F02 signoff.
try {
 for(const [id,lang,old] of [['activity','en',true],['activity','zh-CN'],['remote','zh-TW'],['partial','en'],['top','en'],['oversize','en'],['empty','en'],['chat','en']]) {
  const mobile=lang==='zh-TW';const ctx=await browser.newContext({colorScheme:lang==='en'?'dark':'light',locale:lang,viewport:mobile?{width:390,height:844}:{width:1440,height:950},isMobile:mobile,hasTouch:mobile});
  if(old)await ctx.route('**/api/agent/version*',async route=>{const response=await route.fetch();const j=await response.json();j.capabilities=j.capabilities.filter(c=>c!=='session-activity-analytics');await route.fulfill({response,json:j});});
  await ctx.addInitScript(({id,cwd,lang,backend})=>{localStorage.setItem('pi-locale',lang);localStorage.setItem('pi-web:session-cwd:'+backend,JSON.stringify({[id]:cwd}));},{id,cwd,lang,backend:'default'});
  const p=await ctx.newPage();p.setDefaultTimeout(12000);let hits=0,prompts=0,events=0;const errors=[];
  p.on('pageerror',e=>errors.push(e.name));p.on('request',r=>{if(r.url().includes('/analytics'))hits++;if(r.url().includes('/events'))events++;if(r.postData()?.includes('"prompt"'))prompts++;});
  console.log('START',id,lang,old?'capability simulation':'C3');
  const ready=p.waitForResponse(r=>r.url().includes('/sessions/'+id+'/state'));await p.goto(base+'/?session='+id);assert.equal((await ready).status(),200);
  const trigger=p.getByRole('button',{name:mobile?'工作階段資訊':lang==='en'?'Session info':'会话信息',exact:true});
  await trigger.click();await p.locator('.sd-metrics').first().waitFor();await p.waitForTimeout(500);
  const tabs=p.locator('.activity-nav button');assert.equal(hits,0);
  assert.equal(await p.locator('html').evaluate(el=>el.classList.contains('dark')),lang==='en');
  if(old){assert.equal(await tabs.count(),0);console.log('PASS simulated missing capability');await ctx.close();continue;}
  const open=async button=>{const [r]=await Promise.all([p.waitForResponse(r=>r.url().includes('/analytics')),button.click()]);assert.equal(new URL(r.url()).searchParams.get('cwd'),cwd);const j=await r.json();console.log('analytics',r.status(),j.code??j.source,j.tools?.total);await p.locator('.activity-panel table,.activity-panel [role=alert]').first().waitFor();return j;};
  const overview=await p.locator('.sd-metrics').innerText();
  const j=await open(tabs.nth(1));assert.equal(hits,1);
  const panel=p.locator('.activity-panel');
  if(id==='oversize'){assert.equal(j.code,'analytics_limit_exceeded');assert.match(await panel.innerText(),/exceeds/);await p.waitForTimeout(5000);assert.equal(hits,1);}
  else {
   assert.equal(j.sessionId,id);assert.equal(await panel.locator('tbody tr').count(),j.tools.byName.length);
   if(id==='activity'){assert.deepEqual([j.tools.total,j.tools.success,j.tools.errorResults,j.tools.unresolved],[6,3,1,2]);assert.match(await panel.innerText(),/未归属工具/);assert.deepEqual(j.files.reads,{attempts:2,success:1,errors:1,unresolved:0});assert.equal(j.files.edits.unresolved,1);}
   if(id==='partial'){assert.equal(j.complete,false);assert.doesNotMatch(await panel.innerText(),/%/);await panel.locator('.activity-partial').waitFor();}
   if(id==='top'){assert.equal(j.tools.otherCalls,3);assert.match(await panel.innerText(),/3 calls from other tools/);}
   await tabs.nth(2).click();assert.equal(hits,1);assert.equal(await panel.locator('tbody tr').count(),j.files.byPath.length);
   if(id==='top')assert.match(await panel.innerText(),/2 more files/);
   if(id==='remote'){assert.deepEqual(j.files.byPath.map(f=>[f.workspaceId,f.path]),[['ssh-1','/srv/same'],['ssh-2','/srv/same']]);assert.equal(await panel.getByText('/srv/same',{exact:true}).count(),2);}
   if(id==='empty')assert.equal(j.tools.total,0);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await tabs.first().click();assert.equal(await p.locator('.sd-metrics').innerText(),overview);
   await tabs.nth(1).click();await p.waitForTimeout(id==='activity'?5000:700);assert.equal(hits,1);
   const newer=await open(tabs.last());assert.notEqual(newer.snapshotAt,j.snapshotAt);assert.equal(hits,2);
  }
  if(id==='chat'){
   await trigger.click(); const input=p.locator('textarea');await input.fill('joint echo');await input.press('Enter');await p.getByText('C2 joint reply',{exact:true}).first().waitFor();assert.equal(prompts,1);assert.ok(events>0);assert.equal(hits,2);
   await trigger.click();const live=await open(tabs.nth(1));assert.equal(live.source,'runtime');await p.reload();await p.getByText('C2 joint reply',{exact:true}).first().waitFor();assert.equal(prompts,1);assert.equal(hits,3);console.log('PASS chat SSE runtime reload',events,prompts,live.tools.pending);
  }
  assert.deepEqual(errors,[]);console.log('PASS',id,hits);await ctx.close();
 }
} finally {await browser.close();}
