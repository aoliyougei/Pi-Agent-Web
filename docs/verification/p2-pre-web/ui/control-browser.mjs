// Isolated fixture origin; prove which side of the transport lost a synthetic POST.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {gate} from './control.mjs';
let executions=0;
const server=createServer((req,res)=>{if(req.method==='POST')executions++;res.writeHead(200,{'content-type':'text/html'}).end('ok');});
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try{
  for(const mode of ['before','after','delay']){
    const page=await browser.newPage();const rule=gate('x',mode,'approval');
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.route('**/api/**',rule.handle);
    const baseline=executions;
    const request=page.evaluate(()=>fetch('/api/agent/x',{method:'POST',body:JSON.stringify({type:'extension_ui_response'})}).then(r=>r.status,()=>0));
    const hit=await rule.hit;
    rule.release();const status=await request;
    assert.equal(status,mode==='delay'?200:0);assert.equal(executions-baseline,mode==='before'?0:1);
    console.log(JSON.stringify({...hit,fixtureExecutions:executions-baseline,deliveredStatus:status}));await page.close();
  }
}finally{await browser.close();server.close();}
