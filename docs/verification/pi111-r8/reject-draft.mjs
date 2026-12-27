// Run while the R4 oauth-rpc fixture has the original missing model and a working fallback.
import assert from 'node:assert/strict';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
const snapshot=async()=> (await fetch('http://127.0.0.1:8081/snapshot')).json();
const {sid,home}=await snapshot();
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
  await page.getByText('gemini-helium',{exact:true}).first().waitFor();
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
  release.resolve();await page.getByText(/google-ai-ultra\/gemini-helium.*unavailable/i).first().waitFor();
  await stop.waitFor({state:'hidden'});await previews.nth(9).waitFor();
  assert.equal(await input.inputValue(),'original\n\nnew draft');assert.equal(await previews.count(),10);
  const {unchanged,authUnchanged,setModel,calls}=await snapshot();
  assert(unchanged&&authUnchanged&&!setModel&&!calls&&posts===1);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({step:'PASS',posts,unchanged,authUnchanged,setModel,calls,merged:true,images:10,stop:await stop.count(),errors}));
}finally{release.resolve();await browser.close()}
