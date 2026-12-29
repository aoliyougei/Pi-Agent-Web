// D: synthetic unavailable provider; compare historical messages and model, relay commands.
import assert from 'node:assert/strict';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
const sid='unavailable',home='/tmp/j/home/project';
const snapshot=async()=>{const {context}=await (await fetch('http://127.0.0.1:30141/api/sessions/'+sid+'?cwd='+encodeURIComponent(home))).json();return JSON.stringify([context.messages,context.model])};
const before=await snapshot();
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({locale:'en-US',viewport:{width:1550,height:960}});
page.setDefaultTimeout(12000);
const errors=[]; page.on('pageerror',e=>errors.push(e.name));
const input=page.locator('textarea:visible').last(), stop=page.locator('button[title="Stop agent"]:visible');
const release=Promise.withResolvers(),held=Promise.withResolvers();
const previews=page.locator('img[style*="56px"]');
const upload=async(count,total)=>{
  const data=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=4;return c.toDataURL().split(',')[1]});
  await page.locator('input[type=file][accept*="image"]').first().setInputFiles(Array.from({length:count},(_,i)=>({name:`attachment-${i}.png`,mimeType:'image/png',buffer:Buffer.from(data,'base64')})));
  await previews.nth(total-1).waitFor();assert.equal(await previews.count(),total);
};
let posts=0;
try {
  await page.addInitScript(({sid,home})=>localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[sid]:home})),{sid,home});
  await page.goto('http://127.0.0.1:30141/?session='+sid);
  await page.locator('.model-selector.is-toolbar').waitFor();
  await page.route('**/api/agent/'+sid+'*',async route=>{
    const r=route.request();if(r.method()!=='POST'||r.postDataJSON().type!=='prompt')return route.continue();
    posts++;const response=await route.fetch(),body=await response.json();
    held.resolve({status:response.status(),code:body.code,accepted:body.accepted,images:r.postDataJSON().images?.length});
    await release.promise;await route.fulfill({response});
  });
  await upload(1,1);await input.fill('original');await input.press('Enter');
  const rejection=await held.promise;console.log(JSON.stringify({sid,rejection}));
  assert.equal(rejection.code,'prompt_rejected');assert.equal(rejection.accepted,false);assert.equal(rejection.images,1);
  await input.fill('new draft');await upload(9,9);
  assert(await page.locator('button[title^="Queue this message"]').isDisabled());
  await input.press('Enter');assert.equal(await input.inputValue(),'new draft');assert.equal(posts,1);
  release.resolve();await page.locator('[data-model-unavailable]').waitFor();
  await stop.waitFor({state:'hidden'});await previews.nth(9).waitFor();
  assert.equal(await input.inputValue(),'original\n\nnew draft');assert.equal(await previews.count(),10);
  const unchanged=(await snapshot())===before;const setModel=(await (await fetch('http://127.0.0.1:8085/counts')).json()).rows.filter(x=>x.sid===sid&&x.cmd==='set_model').length;
  assert(unchanged&&!setModel&&posts===1);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({step:'PASS',posts,unchanged,setModel,merged:true,images:10,stop:await stop.count(),errors}));
}finally{release.resolve();await browser.close()}
