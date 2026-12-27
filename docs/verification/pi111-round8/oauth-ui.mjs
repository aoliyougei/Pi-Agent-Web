// Chromium talks to the unmodified Web; only supervisor actions use port 8081.
import {chromium} from '/tmp/web-browser/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
const mode=process.argv[2],resume=process.argv[3]==='resume',base='http://127.0.0.1:30141',ultra='google-ai-ultra',modelId='gemini-helium';
const control=async(action='snapshot')=>{const r=await fetch('http://127.0.0.1:8081/'+action);assert.equal(r.status,200);return r.json()};
const initial=await control(),{sid,home:cwd}=initial;
const req=(path,body,method=body?'POST':'GET')=>fetch(base+'/api/'+path,{method,headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
async function get(path,body){const r=await req(path,body);assert.equal(r.status,200,path);return r.json()}
const session='sessions/'+sid,agent='agent/'+sid,q='?cwd='+encodeURIComponent(cwd);
const state=async()=> (await get(agent,{type:'get_state',cwd})).data;
const log=(step,data)=>console.log(JSON.stringify({at:Date.now(),mode,step,...data}));
const snapshot=async step=>{const {trace,home,...s}=await control();log(step,{...s,commands:trace.filter(x=>x.type).map(x=>x.type)});return s};
if(!resume&&['empty','available','restart','extension','compatible'].includes(mode)){const s=await control(mode);assert.notEqual(s.pid,initial.pid)}
const v=await get('agent/version');assert.equal(v.serverVersion,'0.5.0');assert.equal(v.piVersion,'1.11.0');log('identity',{v,pid:(await control()).pid});await get('cwd/validate',{cwd});
const detail=()=>get(session+q);const before=await detail();const expected=mode==='restart'?{provider:'local',modelId:'echo'}:{provider:ultra,modelId};assert.deepEqual(before.context.model,expected);assert.ok(JSON.stringify(before.context.messages).includes('o8-seed'));
if(!resume&&['restart','available','empty','extension','compatible'].includes(mode)){
  const r=await req(agent+'/events'+q);assert.equal(r.status,200);await r.body.cancel();const {trace}=await control();assert(!trace.some(t=>t.path.endsWith('/sessions')));log('cold detail and SSE without LIST',{requests:trace.map(t=>t.path),model:before.context.model});
}
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({locale:'en-US',viewport:{width:1550,height:945}});page.setDefaultTimeout(10000);
const errors=[],logins=[];page.on('pageerror',e=>errors.push(e.name));page.on('request',r=>{if(r.url().includes('/auth/login/'))logins.push(true)});
const input=page.locator('textarea:visible').last(),stop=page.locator('button[title="Stop agent"]:visible');
const button=name=>page.getByRole('button',{name,exact:true}).first();
const send=async message=>{await input.fill(message);const pending=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/'+agent&&r.request().postDataJSON().type==='prompt');await input.press('Enter');return pending};
try{
  await page.addInitScript(({sid,cwd,mode,ultra})=>{localStorage.setItem('pi-web:session-cwd:default',JSON.stringify({[sid]:cwd}));if(mode==='settings')localStorage.setItem('pi-web:settings-navigation',JSON.stringify({selections:{models:JSON.stringify({type:'oauth',providerId:ultra})}}))},{sid,cwd,mode,ultra});
  await page.goto(base+'/?session='+sid);await page.getByText('o8-seed',{exact:true}).first().waitFor();await input.waitFor();
  if(mode==='settings'){
    const p=await get('auth/providers');assert(!p.oauthProviders.some(o=>o.id===ultra));assert.equal(p.oauthProviders.length,9);assert(p.apiKeyProviders.some(x=>x.id==='google'));
    for(const stage of ['initial','refresh']){
      if(stage==='refresh'){await page.reload();await input.waitFor()}
      const read=page.waitForResponse(r=>r.url().endsWith('/auth/providers'));await button('Settings').click();await button('Models').click();assert.equal((await read).status(),200);
      await button('Add provider').click();const codex=p.oauthProviders.find(o=>o.id==='openai-codex');await page.getByText(codex.name,{exact:true}).first().waitFor();
      const body=await page.locator('body').innerText();assert(!/Google AI Ultra|google-ai-ultra/i.test(body));for(const o of p.oauthProviders)assert(body.includes(o.name));
      await page.getByText(codex.name,{exact:true}).first().click();await button('Login').waitFor();assert.equal(logins.length,0);log(stage,{visible:9,staleEntry:false,automaticLogin:0,otherLoginAvailable:true});
    }
    const r=await req('auth/login/'+ultra);assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/text\/event-stream/);const text=await r.text();assert.match(text,/Unknown provider/);assert.doesNotMatch(text,/https?:\/\//);log('SSE',{status:r.status,unknown:true,authorizationURL:false});
  }else if(mode==='google'){
    const path='auth/api-key/google';const configured=async()=> (await get('auth/providers')).apiKeyProviders.find(o=>o.id==='google').configured;
    assert.equal(await configured(),false);await get(path,{apiKey:randomBytes(24).toString('hex')});assert.equal(await configured(),true);const removed=await req(path,undefined,'DELETE');assert.equal(removed.status,200);assert.equal(await configured(),false);log('temporary google API key',{configured:[false,true,false]});
  }else if(mode==='restart'){
    assert.deepEqual((await state()).model,{provider:'local',id:'echo'});const s=await snapshot('persisted');assert.equal(s.calls,1);assert(s.authUnchanged);
  }else{
    const label=mode==='compatible'?'Phase 2 Echo':modelId;
    if(mode==='compatible')assert((await get('models'+q)).modelList.some(m=>m.provider===ultra&&m.id===modelId&&m.name===label));
    await page.getByText(label,{exact:true}).first().waitFor();log('original visible',{model:before.context.model,label,messages:before.context.messages.length});
    if(mode==='switch'||mode==='compatible'){
      if(mode==='switch'){
        const pre=await snapshot('before switch');assert(pre.authUnchanged&&pre.unchanged&&pre.calls===0&&pre.setModel===0);
        await page.locator('button[title="Change model"]:visible').first().click();const changed=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes(agent)&&r.request().postDataJSON().type==='set_model');await page.getByText('Local control',{exact:true}).last().click();assert.equal((await changed).status(),200);await page.getByText('Local control',{exact:true}).first().waitFor();
        const switched=await snapshot('explicit selection');assert.equal(switched.setModel,1);assert.equal(switched.calls,0);
      }
      assert.equal((await send('o8-continue')).status(),200);await stop.waitFor({state:'hidden'});await page.waitForFunction(()=>document.querySelector('button[title="Stop agent"]')===null);
      for(let i=0;i<120&&(await state()).isPromptRunning;i++)await page.waitForTimeout(50);
      const last=(await detail()).context.messages.at(-1);assert.equal(last.role,'assistant');assert.equal(last.provider,mode==='switch'?'local':ultra);assert.equal(last.model,mode==='switch'?'echo':modelId);const answer=mode==='switch'?'fixture-confirmed':'echo:o8-continue';assert(last.content.some(c=>c.text===answer));await page.getByText(answer,{exact:true}).last().waitFor();const done=await snapshot('answer');assert.equal(done.calls,1);assert(done.authUnchanged);
    }else{
      assert(['reject','empty','available','extension'].includes(mode));const count=mode==='extension'?1:0;const models=(await get('models'+q)).modelList;log('choices',{count:models.length,local:models.some(m=>m.provider==='local')});if(mode==='empty')assert.equal(models.length,0);else assert(models.some(m=>m.provider==='local'));
      const draft='blocked-'+mode;const r=await send(draft),result=await r.json();log('reject',{status:r.status(),code:result.code,accepted:result.accepted,original:result.error?.includes(ultra+'/'+modelId)});assert.equal(result.code,'prompt_rejected');assert.equal(result.accepted,false);assert(result.error.includes(ultra+'/'+modelId));
      const visible=await page.getByText(/google-ai-ultra\/gemini-helium.*unavailable/i).first().waitFor({timeout:4000}).then(()=>true,()=>false);await page.waitForTimeout(450);
      const restored=await input.inputValue()===draft;const busy=await stop.count();const after=await detail();const unchanged=JSON.stringify(after.context.messages)===JSON.stringify(before.context.messages);const st=await state();log('UI',{visible,restored,busy,unchanged,model:st.model,running:st.isPromptRunning,streaming:st.isStreaming});
      for(const type of ['steer','follow_up','compact','auto-name']){
        const res=type==='auto-name'?await req(session+'/auto-name'+q,{}):await req(agent,{type,cwd,...(type==='compact'?{}:{message:'denied'})});const original=JSON.stringify((await res.json()).error).includes(ultra+'/'+modelId);log(type,{status:res.status,original});assert(!res.ok&&original);
      }
      const s=await snapshot('blocked');assert.equal(s.calls,count);assert(s.authUnchanged&&s.unchanged&&s.setModel===0);assert.deepEqual(st.model,{provider:ultra,id:modelId});assert(visible&&restored&&!busy&&unchanged&&!st.isPromptRunning&&!st.isStreaming);
    }
  }
  assert.equal(errors.length,0);log('PASS',{errors});
}finally{await browser.close()}
