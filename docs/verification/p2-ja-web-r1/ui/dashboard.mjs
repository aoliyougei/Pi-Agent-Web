// Baseline/sampler smoke only. Same mixed file per isolated RPC; no app mocks.
import assert from 'node:assert/strict';
import { chromium } from '/tmp/web-browser/node_modules/playwright/index.mjs';
const [name, id='p2-mixed',cwd='/tmp/p2/home/mixed']=process.argv.slice(2);
const origin='http://127.0.0.1:30141';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let stage='setup';
try {
  const page=await browser.newPage({locale:'en-US',viewport:{width:1440,height:900}});
  page.setDefaultTimeout(12000);
  const errors=[],calls=[];
  page.on('pageerror',e=>errors.push(e.name));
  page.on('request',r=>{const p=new URL(r.url()).pathname;if(p===`/api/sessions/${id}`||p===`/api/agent/${id}`) calls.push([r.method(),p]);});
  await page.addInitScript(({cwd,id})=>localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd})),{id,cwd});
  const detail=page.waitForResponse(r=>new URL(r.url()).pathname===`/api/sessions/${id}`);
  await page.goto(origin+'/?session='+id);
  stage='detail';const response=await detail;assert.equal(response.status(),200);
  const {stats}=await response.json();
  if(id==='p2-mixed'){assert.equal(stats.tokens.total,280);assert.equal(stats.cost,0.875);}
  const btn=page.getByRole('button',{name:'Session info',exact:true});
  await btn.waitFor();
  await page.locator('textarea:visible').last().waitFor();
  const dashboard=page.locator('.session-dash');
  stage='samples';
  const samples=[];
  for(let i=-2;i<20;i++){
    const start=calls.length;
    await btn.evaluate(el=>{
      window.openTime=new Promise(resolve=>el.addEventListener('click',()=>{
        const start=performance.now();
        const tick=()=>{
          if(performance.now()-start>5000)return resolve(-1);
          const panel=document.querySelector('.session-dash');
          if(!panel?.getClientRects().length)return requestAnimationFrame(tick);
          requestAnimationFrame(()=>resolve(panel.isConnected?performance.now()-start:-1));
        };
        requestAnimationFrame(tick);
      },{once:true,capture:true}));
    });
    await btn.click();
    const ms=await page.evaluate(()=>window.openTime);
    assert.ok(ms>0);
    await btn.click();await dashboard.waitFor({state:'detached'});
    samples.push({i,ms,requests:calls.length-start});
  }
  assert.deepEqual(errors,[]);
  const series=samples.slice(2).map(r=>r.ms).sort((a,b)=>a-b);
  console.log(JSON.stringify({at:new Date(),name,id,samples,median:(series[9]+series[10])/2,p95:series[18],max:series[19],errors}));
}catch(e){console.log(JSON.stringify({at:new Date(),stage,error:e.name,reason:e.message.split('\n')[0].slice(0,90)}));process.exitCode=1;}
finally{await browser.close();}
