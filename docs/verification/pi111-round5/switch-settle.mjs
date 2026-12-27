// Isolated Chromium peer only. Gate delivery of a real Web state response, not its contents.
import {createServer} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
import {api, ask, cmd, ctl, cwd, detail, idle, make, wait, web} from './api.mjs';
const mode=process.argv[2];
assert.ok(['switch','early','late','away','cancel'].includes(mode));
let stream,turn=0;
function push(delta,finish_reason=null){
  stream.write('data: '+JSON.stringify({id:'local',object:'chat.completion.chunk',choices:[{index:0,delta,finish_reason}]})+'\n\n');
  if(finish_reason)stream.end('data: [DONE]\n\n');
}
const finish=()=>{push({content:'-finished'});push({},'stop')};
const server=createServer(async(req,res)=>{
  for await(const data of req)void data;
  if(req.url!=='/v1/chat/completions')return res.writeHead(400).end();
  stream=res;turn++;res.writeHead(200,{'content-type':'text/event-stream'});
  if(turn>1){push({role:'assistant',content:'fresh-complete'});push({},'stop');return}
  if(mode==='cancel'){
    push({role:'assistant',reasoning_content:'private-probe'});
    push({tool_calls:[{index:0,id:'call-probe',type:'function',function:{name:'meter',arguments:'{"arg":'}}]});
  }else push({role:'assistant',content:'running-probe'});
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const orig=await api('models-config');assert.ok(!orig.providers.switchtest);
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({locale:'en-US',viewport:{width:1600,height:980}});page.setDefaultTimeout(12000);
const errors=[];page.on('pageerror',e=>errors.push(e.name));
const stop=page.locator('button[title="Stop agent"]:visible');
const exact=v=>page.getByText(v,{exact:true}).first();
const send=async v=>{const input=page.locator('textarea:visible').last();await input.fill(v);await input.press('Enter')};
const log=(name,detail)=>console.log(Date.now(),name,JSON.stringify(detail));
const gate=Promise.withResolvers();
try{
  await api('cwd/validate',{cwd});const b=await make();await ask(b,'peer-seed');await cmd(b,'set_session_name',{name:`Other-${b}`});
  const a=await make('joint',['read']);await cmd(a,'set_auto_compaction',{enabled:false});await ask(a,'home-seed');await cmd(a,'set_session_name',{name:`Active-${a}`});
  const p={api:'openai-completions',baseUrl:`http://127.0.0.1:${server.address().port}/v1`,apiKey:'JOINT_LOCAL_KEY',models:[{...orig.providers.joint.models[0],reasoning:true}]};
  await api('models-config',{...orig,providers:{...orig.providers,switchtest:p}},'PUT');await cmd(a,'set_model',{provider:'switchtest',modelId:'echo'});
  await page.addInitScript(({a,b,cwd})=>{
    localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[a]:cwd,[b]:cwd}));window.events=[];
    window.EventSource=class extends EventSource{constructor(url,...args){super(url,...args);if(!String(url).includes(`/agent/${a}/events`))return;
      this.addEventListener('message',e=>{const x=JSON.parse(e.data);window.events.push([Date.now(),x.assistantMessageEvent?.type??x.type,e.lastEventId])});
    }};
  },{a,b,cwd});
  log('start',{mode,a,b});const before=(await ctl('meter')).executions;
  await page.goto(web.slice(0,-4)+'/?session='+a);await exact('echo:home-seed').waitFor();await send('start-test');await stop.waitFor();
  if(mode==='cancel'){
    await page.getByRole('button',{name:/^Thinking/}).last().click();await exact('private-probe').waitFor();
    await page.getByRole('button',{name:/meter.*Generating parameters/}).waitFor();
  }else await exact('running-probe').waitFor();
  await page.waitForTimeout(3500);
  const leave=async()=>{
    await page.locator(`[title="Other-${b}"]`).click();await exact('echo:peer-seed').waitFor();
    const body=await page.locator('body').innerText();assert.doesNotMatch(body,/running-probe|private-probe|Generating parameters/);
    assert.equal(await page.getByRole('button',{name:/^Thinking|^meter/}).count(),0);assert.equal(await stop.count(),0);
  };
  const back=async()=>{await page.locator(`[title="Active-${a}"]`).click();await exact('echo:home-seed').waitFor()};
  const ended=async()=>{await idle(a);await page.waitForFunction(()=>window.events.some(e=>e[1]==='prompt_done'));await stop.waitFor({state:'hidden'});await exact('running-probe-finished').waitFor()};
  await leave();log('peer clean',{mode});
  if(mode==='away'){
    finish();await idle(a);await back();await exact('running-probe-finished').waitFor();
  }else if(mode==='switch'){
    for(let i=0;i<3;i++){await back();await exact('running-probe').waitFor();if(i!==2)await leave()}
    log('3 round trips',true);finish();await ended();
  }else if(mode==='cancel'){
    await back();await stop.waitFor();const aborted=page.waitForResponse(r=>r.url().endsWith('/agent/'+a)&&r.request().method()==='POST'&&r.request().postDataJSON().type==='abort');
    await stop.click();assert.equal((await aborted).status(),200);await idle(a);await stop.waitFor({state:'hidden'});assert.equal((await ctl('meter')).executions,before);log('abort',{status:200,executions:0});
  }else{
    const captured=Promise.withResolvers();
    if(process.argv[3]==='cdp'){
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Fetch.enable',{patterns:[{urlPattern:`*/sessions/${a}/state*`,requestStage:'Response'}]});
      cdp.on('Fetch.requestPaused',async({requestId,responseStatusCode})=>{
        const {body,base64Encoded}=await cdp.send('Fetch.getResponseBody',{requestId});
        const x=JSON.parse(base64Encoded?Buffer.from(body,'base64').toString():body);
        captured.resolve({status:responseStatusCode,running:x.running,streaming:x.state?.isStreaming,pending:x.state?.isPromptRunning,cdp:true});
        await gate.promise;await cdp.send('Fetch.continueResponse',{requestId});
      });
    }else await page.route(`**/sessions/${a}/state*`,async route=>{
      const r=await route.fetch();const x=await r.json();captured.resolve({status:r.status(),running:x.running,streaming:x.state?.isStreaming,pending:x.state?.isPromptRunning});
      await gate.promise;await route.fulfill({response:r});
    },{times:1});
    const delivered=page.waitForResponse(r=>r.url().includes('/sessions/'+a+'/state'));
    await back();const old=await captured.promise;log('captured',old);assert.equal(old.status,200);assert.ok(old.running&&old.streaming);
    await exact('running-probe').waitFor();await stop.waitFor();
    if(mode==='late'){finish();await ended();log('settled before delivery',{stop:await stop.count(),sse:(await page.evaluate(()=>window.events)).slice(-6)})}
    gate.resolve();await (await delivered).finished();log('delivered',mode);
    if(mode==='early'){await page.waitForTimeout(300);finish();await ended()}
  }
  await page.waitForTimeout(600);
  const s=await cmd(a,'get_state');const stale=await stop.isVisible();const sessionMessages=(await detail(b)).context.messages;
  assert.ok(!/private-probe|running-probe|call-probe/.test(JSON.stringify(sessionMessages)));
  log('post',{streaming:s.isStreaming,pending:s.isPromptRunning,stop:stale,errors,events:await page.evaluate(()=>window.events.slice(-10))});
  assert.ok(!s.isStreaming&&!s.isPromptRunning);
  if(stale&&process.argv[4]!=='immediate'){await stop.waitFor({state:'hidden',timeout:20000});log('recovered',{stop:await stop.count()})}
  await send('next-test');await exact('fresh-complete').waitFor();await idle(a);assert.equal(turn,2);assert.equal((await ctl('meter')).executions,before);assert.deepEqual(errors,[]);log('followup',{turn,errors});
  assert.equal(stale,false,'settled session must not reactivate after returning');
  console.log('PASS',mode);
}finally{
  gate.resolve();if(stream&&!stream.destroyed&&!stream.writableEnded)push({},'stop');await browser.close();server.close();await api('models-config',orig,'PUT');
}
