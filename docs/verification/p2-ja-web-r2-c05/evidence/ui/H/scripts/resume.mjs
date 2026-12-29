// Chromium peer on isolated loopback. Real Web/RPC/SDK, local OpenAI-compatible stream only.
import { createServer } from 'node:http';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { chromium } from '/tmp/web-browser/node_modules/playwright/index.mjs';
import { api, ask, cmd, ctl, cwd, detail, idle, make, tools, wait, web } from './api.mjs';

const original = await api('models-config');
assert.ok(!original.providers.blocks);
let stream, turn = 0;
function chunk(delta, finish_reason = null) {
  assert.ok(stream && !stream.writableEnded);
  stream.write('data: ' + JSON.stringify({id:'probe',object:'chat.completion.chunk',choices:[{index:0,delta,finish_reason}]}) + '\n\n');
  if (finish_reason) stream.end('data: [DONE]\n\n');
}
const provider = createServer(async (req, res) => {
  console.log(JSON.stringify({event:'blocks-request',at:Date.now()}));for await (const buf of req) void buf;
  if (req.url !== '/v1/chat/completions' || stream && !stream.writableEnded) return res.writeHead(400).end();
  stream = res;
  res.writeHead(200, {'content-type':'text/event-stream'}); res.flushHeaders();
  turn++;
  if (turn === 1) chunk({role:'assistant',reasoning_content:'phase-red'});
  else if (turn === 4) chunk({role:'assistant',content:'isolation-start'});
  else {
    chunk({role:'assistant',content:turn === 2 ? 'meter-complete' : 'next-complete'});
    chunk({},'stop');
  }
});
provider.listen(0,'127.0.0.1'); await once(provider,'listening');
const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page = await browser.newPage({locale:'en-US',viewport:{width:1600,height:980}});
page.setDefaultTimeout(15000);
const errors=[]; page.on('pageerror',e=>errors.push(e.name));
const text = value => page.getByText(value,{exact:true});
const send = async value => {const input=page.locator('textarea:visible').last();await input.fill(value);await input.press('Enter')};
const state = () => page.evaluate(()=>window.probe);
async function disconnect() {
  const before=await state();
  const last=before.ids.at(-1);
  await page.evaluate(()=>{const s=window.activeStream;s.close();s.dispatchEvent(new Event('error'))});
  await page.waitForFunction(n=>window.probe.connected>n,before.connected);
  const after=await state();
  assert.ok(last);assert.equal(after.cursors.at(-1),String(last));
  console.log('resumed cursor',last,'connected',after.connected);
}
try {
  await api('cwd/validate',{cwd});
  const mode=process.argv[2]??'natural';
  assert.ok(['natural','state-last','events-last'].includes(mode));
  const other=await make();await ask(other,'peer-ready');await cmd(other,'set_session_name',{name:`Peer-${other}`});
  const id=await make('joint',['read']);await cmd(id,'set_auto_compaction',{enabled:false});
  await ask(id,'home-ready');await cmd(id,'set_session_name',{name:`Home-${id}`});
  assert.ok((await tools(id)).includes('meter'));
  const p=original.providers.joint;
  const blocks={api:'openai-completions',baseUrl:`http://127.0.0.1:${provider.address().port}/v1`,apiKey:'JOINT_LOCAL_KEY',models:[{...p.models[0],reasoning:true}]};
  await api('models-config',{...original,providers:{...original.providers,blocks}},'PUT');
  await cmd(id,'set_model',{provider:'blocks',modelId:'echo'});
  await cmd(id,'set_thinking_level',{level:'medium'});
  const count=async()=> (await ctl('meter')).executions;
  const start=await count();
  await page.addInitScript(({id,other,cwd})=>{
    localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[id]:cwd,[other]:cwd}));
    const t=window.probe={cursors:[],ids:[],connected:0,events:[],snapshots:0};
    window.EventSource=class extends EventSource {
      constructor(url,...args){
        super(url,...args);
        if(!String(url).includes('/agent/'+id+'/events'))return;
        window.activeStream=this;t.cursors.push(new URL(url,location.href).searchParams.get('cursor'));
        this.addEventListener('message',e=>{
          const d=JSON.parse(e.data);
          if(d.type==='connected')t.connected++;
          if(d.type==='message_start'&&!e.lastEventId)t.snapshots++;
          if(e.lastEventId)t.ids.push(Number(e.lastEventId));
          t.events.push(d.assistantMessageEvent?.type??d.type);
        });
      }
    };
  },{id,other,cwd});
  await page.goto(web.slice(0,-4)+'/?session='+id);await text('echo:home-ready').first().waitFor();
  console.log(new Date().toISOString(),'session',id,'peer',other);
  await send('block-check');await wait(()=>turn===1);
  await page.getByRole('button',{name:/^Thinking/}).last().click();
  await text('phase-red').waitFor();await disconnect();
  chunk({reasoning_content:'-blue'});await text('phase-red-blue').waitFor();
  assert.equal(await text('phase-red-blue').count(),1);
  assert.equal((await cmd(id,'get_state')).isStreaming,true);
  console.log('PASS Thinking delta joined once in flight');
  chunk({tool_calls:[{index:0,id:'test-call',type:'function',function:{name:'meter',arguments:'{"arg":'}}]});
  await page.getByRole('button',{name:/meter.*Generating parameters/}).click();
  await page.waitForFunction(()=>[...document.querySelectorAll('pre')].some(x=>x.textContent==='{"arg":'));
  await disconnect();
  chunk({tool_calls:[{index:0,function:{arguments:'23}'}}]});
  await page.waitForFunction(()=>[...document.querySelectorAll('pre')].filter(x=>x.textContent==='{"arg":23}').length===1);
  assert.equal(await count(),start);assert.equal((await cmd(id,'get_state')).isStreaming,true);
  console.log('PASS tool delta joined once before execution');
  chunk({},'tool_calls');await idle(id);await text('meter-complete').waitFor();
  assert.equal(await count(),start+1);
  const messages=(await detail(id)).context.messages;
  const result=messages.filter(m=>m.role==='toolResult'&&m.toolCallId==='test-call');
  assert.equal(result.length,1);assert.equal(result[0].isError,false);
  await send('followup');await text('next-complete').first().waitFor();await idle(id);
  await page.waitForFunction(()=>window.probe.events.filter(x=>x==='prompt_done').length===2);
  const t=await state();
  assert.equal(t.connected,3);assert.equal(t.snapshots,0);
  assert.ok(t.ids.every((v,i)=>!i||v===t.ids[i-1]+1));
  for(const kind of ['thinking_delta','toolcall_delta'])assert.equal(t.events.filter(x=>x===kind).length,2);
  assert.equal(t.events.filter(x=>x==='toolcall_end').length,1);
  assert.equal(await page.getByText('Generating parameters...').count(),0);
  console.log('PASS one execution, idle and followup',JSON.stringify(t));
  await send('isolation');await text('isolation-start').waitFor();
  await page.locator(`[title="Peer-${other}"]`).click();await text('echo:peer-ready').first().waitFor();
  chunk({content:'-while-away'});
  await wait(async()=> (await ctl('trace')).some(x=>x.url.includes('/sessions/'+other)));
  assert.ok(!(await page.locator('body').innerText()).includes('isolation-start'));
  // Diagnostic controls delay only request dispatch, never replace a response.
  if(mode!=='natural')await page.route(`**/${id}/${mode==='events-last'?'events':'state'}*`,async route=>{
    await new Promise(resolve=>setTimeout(resolve,800));await route.continue();
  });
  const status=page.waitForResponse(r=>r.url().includes(`/sessions/${id}/state`));
  await page.evaluate(()=>{
    const log=window.switchLog=[];
    let previous='';
    new MutationObserver(()=>{
      const s=document.body.innerText;
      const markers=[s.includes('isolation-start'),s.includes('-while-away'),s.includes('-returned')];
      if(String(markers)!==previous){previous=String(markers);log.push({at:Date.now(),markers})}
    }).observe(document.body,{subtree:true,childList:true,characterData:true});
    new PerformanceObserver(list=>{for(const e of list.getEntries())if(e.name.includes('/state'))log.push({stateResponse:Math.round(performance.timeOrigin+e.responseEnd)})}).observe({type:'resource'});
  });
  await page.locator(`[title="Home-${id}"]`).click();
  await page.waitForFunction(()=>window.probe.snapshots===1);
  const response=await status;assert.equal(response.status(),200);assert.ok((await response.json()).state.isStreaming);
  const fresh=await state();assert.equal(fresh.cursors.at(-1),null);assert.equal(fresh.snapshots,1);
  await wait(async()=> (await ctl('trace')).some(x=>x.type==='get_tools'&&x.url.includes(id)&&x.at>response.request().timing().startTime));
  const full='isolation-start-while-away-returned';
  chunk({content:'-returned'});
  await page.waitForFunction(n=>window.probe.ids.length>n,fresh.ids.length);
  let rendered=true;
  try {await text(full).waitFor({timeout:5000})}catch(e){if(e.name!=='TimeoutError')throw e;rendered=false}
  const now=await state();assert.equal(now.events.at(-1),'text_delta');
  assert.equal((await cmd(id,'get_state')).isStreaming,true);
  assert.equal(now.events.filter(x=>x==='prompt_done').length,2);
  console.log('SWITCH',JSON.stringify({mode,rendered,log:await page.evaluate(()=>window.switchLog),ids:now.ids.slice(-3),inFlight:true,at:Date.now()}));
  chunk({},'stop');await idle(id);await page.waitForFunction(()=>window.probe.events.filter(x=>x==='prompt_done').length===3);
  assert.equal(await text('isolation-start-while-away-returned').count(),1);
  assert.ok(!JSON.stringify((await detail(other)).context.messages).includes('isolation-start'));
  await send('after-switch');await wait(()=>turn===5);await idle(id);
  await page.waitForFunction(()=>window.probe.events.filter(x=>x==='prompt_done').length===4);
  assert.equal(await text('isolation-start-while-away-returned').count(),1);
  assert.equal(await count(),start+1);assert.deepEqual(errors,[]);
  console.log('PASS peer clean, final content once, idle, followup; cursors', (await state()).cursors);
  assert.ok(rendered,'in-flight text after snapshot and next delta');
} catch(e) {
  console.log('DIAGNOSTIC',turn,errors,JSON.stringify(await state()));
  throw e;
} finally {
  if(stream&&!stream.writableEnded)chunk({},'stop');
  await browser.close();provider.close();await api('models-config',original,'PUT');
}
