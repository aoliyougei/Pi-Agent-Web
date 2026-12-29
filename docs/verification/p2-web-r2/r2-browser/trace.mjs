// Chromium with isolated HTTP fixtures; no provider connections.
import assert from 'node:assert/strict';
import { chromium } from '/tmp/web-browser/node_modules/playwright/index.mjs';
const browser = await chromium.launch({ executablePath:'/usr/bin/chromium', args:['--no-sandbox','--disable-dev-shm-usage'] });
const base = 'http://127.0.0.1:30141';
const model = {provider:'sample', modelId:'echo:1'};
const cwd = '/tmp/fixture';
const session = {id:'web111',cwd,projectRoot:cwd,projectKey:cwd,path:cwd+'/a.jsonl',messageCount:1,firstMessage:'Test',created:'2026-12-26',modified:'2026-12-26'};
const rates = {input:2,output:8,cacheRead:0.2,cacheWrite:2.5};
const metadata = {contextWindow:512000,maxTokens:32000,providerRecommended:true,input:['text','image'],reasoning:true,
  pricing:{currency:'USD',unitTokens:1000000,...rates,imageOutput:12,tiers:[200000,500000].map(inputTokensAbove=>({...rates,inputTokensAbove,input:4}))}};
const scenarios = {
  async dialogs({page,posts,data,open}) {
    const a={type:'extension_ui_request',method:'input',id:'a',title:'A',blockedKind:'question'};
    const b={...a,id:'b',blockedKind:'permission',method:'confirm',message:'B'};
    const emit=r=>page.evaluate(event=>window.emit(event),r);
    const dialog=page.locator('[role=dialog][data-extension-dialog]');
    await emit(a);
    await dialog.locator('[data-kind=question]').waitFor();
    await dialog.locator('input').fill('fixture');
    await emit(a); await emit(b);
    await dialog.locator('[data-queued]').waitFor();
    assert.ok(await dialog.locator('input').evaluate(el=>el.value.length===7 && document.activeElement===el));
    await dialog.locator('input').press('Enter');
    await dialog.locator('[data-kind=permission]').waitFor();
    const cancelled=page.waitForResponse(r=>r.request().method()==='POST' && r.request().postDataJSON()?.id==='b');
    await page.keyboard.press('Escape');
    await cancelled;
    await dialog.waitFor({state:'detached'});
    assert.deepEqual(posts,['extension_ui_response','extension_ui_response']);
    await emit({...a,id:'c',blockedKind:'auth',expiresAt:Date.now()+1500});
    await dialog.locator('[data-kind=auth]').waitFor();
    await dialog.waitFor({state:'detached'});
    assert.equal(posts.length,2);
    assert.equal(data.fullReads,0);
    data.state.state.pendingExtensionUi=[{id:'d',method:'editor'}];
    data.full=[{...a,id:'d',method:'editor',prefill:'fixture'}];
    await open();
    await dialog.locator('textarea').waitFor();
    assert.equal(await dialog.locator('[data-kind]').count(),0);
    assert.equal(data.fullReads,1);
    data.state.state.pendingExtensionUi=[];
    await page.evaluate(()=>{window.emit({type:'agent_start'},'7');window.stream.onerror(new Event('error'));});
    await dialog.waitFor({state:'detached'});
    data.failCheck=true;
    await emit({...a,id:'replay'});
    await page.locator('[data-recheck]').waitFor();
    assert.equal(await dialog.count(),0);
    data.failCheck=false;
    await page.locator('[data-recheck]').click();
    await page.locator('[data-recheck]').waitFor({state:'detached'});
    assert.equal(data.fullReads,1);
    assert.equal(await dialog.count(),0);
    assert.equal(posts.length,2);
    data.state.state.pendingExtensionUi=[{id:'lost',method:'input'}];
    await emit({...a,id:'lost'});
    const field=dialog.locator('input');
    await field.fill('fixture');
    await field.evaluate(el=>{for(let i=0;i<2;i++)el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));});
    await dialog.locator('[data-uncertain]').waitFor();
    assert.equal(await field.evaluate(el=>el.value.length),0);
    assert.equal(posts.length,3);
  },
  async groups({page,data,locale}) {
    const trigger=page.getByRole('button',{name:{en:'Session info','zh-CN':'会话信息','zh-TW':'工作階段資訊'}[locale],exact:true});
    await trigger.click();
    const b=page.locator('[data-usage-breakdown]'), rows=b.locator('details');
    await b.waitFor();const before=data.reads;
    assert.equal(await rows.count(),0);
    await b.locator('> summary').press('Enter');
    await rows.first().waitFor();assert.equal(await rows.count(),50);
    assert.match(await rows.first().innerText(),/m00000/);
    const pager=b.locator('[data-usage-pages]');
    await pager.locator('button').last().click();
    assert.match(await rows.first().innerText(),/m00050/);
    await pager.locator('select').selectOption('200');
    assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/m10000/);
    await b.locator('button[aria-pressed]').last().click();assert.equal(await rows.count(),1);
    assert.equal(await pager.count(),0);
    await b.locator('button[aria-pressed]').first().click();assert.equal(await rows.count(),50);
    await b.locator('> summary').click();await rows.first().waitFor({state:'detached'});
    assert.equal(data.reads,before);
  },
  async stats({page,data,locale}) {
    const trigger=page.getByRole('button',{name:{en:'Session info','zh-CN':'会话信息','zh-TW':'工作階段資訊'}[locale],exact:true});
    await trigger.click();
    const details=page.locator('[data-usage-breakdown]');
    await details.locator('> summary').click();
    assert.match(await details.innerText(),/sample \/ echo:1/);
    await details.locator('button').last().click();
    assert.match(await details.innerText(),/220/);
    const before=data.reads;
    await page.evaluate(()=>window.emit({type:'message_update',assistantMessageEvent:{type:'text_delta',delta:'test'}}));
    assert.equal(data.reads,before);
    data.detail.stats.usageBreakdown.byPurpose[0].purpose='tool';
    await page.evaluate(()=>{for(let i=0;i<10;i++)window.emit({type:'entry_appended',entry:{type:'usage',id:'usage1'}});});
    await details.getByText(/Tools|工具/).first().waitFor();
    assert.equal(data.reads,before+1);
    await page.evaluate(()=>window.emit({type:'message_end',message:{role:'assistant',content:[],timestamp:1,usage:{input:30,output:0,cacheRead:0,cacheWrite:0,cost:{total:0}}}}));
    await details.locator('button').first().waitFor({state:'detached'});
    const stats=data.detail.stats;
    stats.assistantMessages++;stats.totalMessages++;stats.tokens.input+=30;stats.tokens.total+=30;
    stats.usageBreakdown.costCoverage.knownCount++;
    for(const row of [stats.usageBreakdown.byModel[0],stats.usageBreakdown.byPurpose[0]]) {
      row.input+=30;row.totalTokens+=30;row.usageCount++;
    }
    await page.evaluate(()=>window.emit({type:'entry_appended',entry:{type:'usage',id:'usage2'}}));
    await details.locator('button').first().waitFor();
    assert.match(await details.innerText(),/250/);
    assert.match(await page.locator('.sd-analysis').innerText(),/360/);
    data.failStats=true;
    await page.evaluate(()=>window.emit({type:'entry_appended',entry:{type:'usage',id:'usage3'}}));
    await details.getByText(/not updated|暂未更新|暫未更新/).first().waitFor();
    assert.equal(data.reads,before+3);
    assert.equal(await details.locator('button').count(),0);
  },
  async availability({page,posts,data,open}) {
    const alert=page.locator('[data-model-unavailable]');
    await page.locator('.model-selector.is-toolbar').waitFor();
    assert.equal(await alert.count(),0);
    data.detail.modelAvailability={...model,status:'unavailable',source:'runtime'};
    data.state.state.model={provider:'other',id:'echo:1'};
    data.state.state.modelAvailability={...model,status:'unavailable',source:'runtime'};
    await open();
    await page.locator('.model-selector.is-toolbar').waitFor();
    await page.waitForFunction(()=>document.querySelector('.model-selector.is-toolbar')?.textContent.includes('Other Echo'));
    assert.equal(await alert.count(),0);
    data.state.state.model={provider:'sample',id:'echo:1'};
    delete data.state.state.modelAvailability;
    data.detail.modelAvailability={...model,status:'unavailable',reason:'authentication_required',source:'runtime',placeholder:true};
    await open();
    await alert.waitFor();
    const input=page.locator('textarea:visible').first();
    await input.fill('draft');
    await alert.locator('button').click();
    await page.locator('[data-model-details]').waitFor();
    assert.equal(await input.inputValue(),'draft');
    assert.deepEqual(posts,[]);
  },
  async models({page,posts,data,open}) {
    const trigger = page.locator('.model-selector.is-toolbar > button:visible').first();
    await trigger.click();
    const more = page.locator('[data-model-details]');
    await more.first().waitFor();
    assert.equal(await more.count(),1);
    if(page.viewportSize().width<600) await more.first().tap();
    else {
      await more.first().focus();
      await page.keyboard.press('Enter');
    }
    const details = page.locator('[data-model-pricing]');
    await details.waitFor();
    assert.match((await details.innerText()).replaceAll(',',''), /200000[\s\S]*500000/);
    await page.keyboard.press('Escape');
    assert.equal(await details.count(),0);
    assert.equal(await more.evaluate(el=>el===document.activeElement),true);
    await page.keyboard.press('Escape');
    assert.equal(await trigger.getAttribute('aria-expanded'),'false');
    delete data.modelList[0].metadata;
    await open();
    await trigger.click();
    await page.getByRole('listbox').waitFor();
    assert.equal(await more.count(),0);
    assert.deepEqual(posts,[]);
  },
};
async function run(name,locale,width,theme) {
  const page = await browser.newPage({viewport:{width,height:875},hasTouch:width<600,colorScheme:theme});
  page.setDefaultTimeout(6000);
  const posts=[], errors=[];
  const data={modelList:[{provider:'sample',id:'echo:1',name:'Echo',metadata},{provider:'other',id:'echo:1',name:'Other Echo'}],
    detail:{sessionId:session.id,filePath:session.path,leafId:'a',context:{model,messages:[],entryIds:[],hasMore:false}},state:{running:false}};
  data.reads=0; data.fullReads=0;
  if(name==='stats') {
    const row={input:200,output:20,cacheRead:0,cacheWrite:0,totalTokens:220,cost:0.002,costSource:'provider',usageCount:1,missingCostCount:0};
    data.detail.stats={tokens:{input:300,output:30,cacheRead:0,cacheWrite:0,total:330},userMessages:1,assistantMessages:1,toolCalls:0,toolResults:0,totalMessages:2,cost:0.002,costSource:'provider',usageBreakdown:{scope:'session_file_all_entries',costCoverage:{knownCount:1,missingCount:1},byModel:[{...row,...model,input:300,output:30,totalTokens:330,usageCount:2,missingCostCount:1}],byPurpose:[{...row,purpose:'conversation'},{purpose:'cache_warm',input:100,output:10,cacheRead:0,cacheWrite:0,totalTokens:110,usageCount:1,missingCostCount:1}]}};
  }
  if(name==='groups') {
    const bucket=n=>({input:n,output:0,cacheRead:0,cacheWrite:0,totalTokens:n,usageCount:n,missingCostCount:0,cost:0,costSource:'provider'});
    const n=10001;
    data.detail.stats={tokens:{input:n,output:0,cacheRead:0,cacheWrite:0,total:n},userMessages:1,assistantMessages:1,toolCalls:0,toolResults:0,totalMessages:2,cost:0,costSource:'provider',usageBreakdown:{scope:'session_file_all_entries',costCoverage:{knownCount:n,missingCount:0},byModel:Array.from({length:n},(_,i)=>({...bucket(1),provider:'fixture',modelId:'m'+String(n-1-i).padStart(5,'0')})),byPurpose:[{...bucket(n),purpose:'conversation'}]}};
  }
  if(name==='stats'||name==='dialogs') {
    data.state={running:true,state:{isStreaming:true}};
    await page.addInitScript(()=>{
      window.EventSource=class {
        readyState=1;
        constructor(url){if(!url.includes('web111/events'))return;window.stream=this;window.emit=(event,id='')=>this.onmessage({data:JSON.stringify(event),lastEventId:id});setTimeout(()=>{if(window.stream===this)console.log('connected');if(window.stream===this)window.emit({type:'connected',isStreaming:true,sessionId:'web111'});},0);}
        close(){if(window.stream===this)window.stream=null;}
      };
    });
  }
  if(name==='availability') {
    data.detail.modelAvailability={...model,source:'history',status:'unknown'};
    data.state={running:true,state:{model:{provider:model.provider,id:model.modelId}}};
  }
  page.on('pageerror',error=>errors.push(error.name));
  await page.addInitScript(lang=>localStorage.setItem('pi-locale',lang),locale);
  await page.route('**/api/**',async route=>{
    const req=route.request(), url=new URL(req.url()), path=url.pathname;
    const json=body=>route.fulfill({json:body});
    if(path==='/api/cwd/validate') return json({cwd,projectKey:cwd,projectRoot:cwd});
    if(req.method()!=='GET') {
      const command=req.postDataJSON()?.type;
      if(command==='get_tools') return json({success:true,data:[]});
      posts.push(command ?? 'unknown');
      if(req.postDataJSON()?.id==='lost') return route.abort();
      return json({success:true,data:[]});
    }
    switch(path){
      case '/api/agent/version': return json({serverVersion:'0.5.0',piVersion:'1.11.0',capabilities:['project-session-discovery']});
      case '/api/agent-backends': return json({backends:[{id:'default',name:'Fixture',hasToken:true}]});
      case '/api/home': return json({home:'/home/node'});
      case '/api/models': return json({models:{},modelList:data.modelList,defaultModel:model});
      case '/api/sessions': return json({sessions:[session],runningSessionIds:[]});
      case '/api/agent/running': return json({runningSessionIds:[]});
      case '/api/subagents/profiles': return json({profiles:[]});
      case '/api/sessions/web111':
        data.reads++;
        if (data.failStats) return route.fulfill({status:503,json:{}});
        return json(data.detail);
      case '/api/sessions/web111/state':
        if(data.failCheck) return route.fulfill({status:409,json:{}});
        if(url.searchParams.get('pendingExtensionUi')==='full') {
          data.fullReads++;
          return json({running:true,state:{pendingExtensionUi:data.full}});
        }
        return json(data.state);
      case '/api/agent/web111': return json(data.state);
      default:return json({});
    }
  });
  const log=(type,req)=>{if(req.url().includes('web111/state')) console.log(Date.now(),type,req.url().includes('=full')?'full':'state')};
  page.on('request',r=>log('start',r));page.on('requestfailed',r=>log('failed',r));page.on('requestfinished',r=>log('done',r));
  page.on('console',m=>{if(m.text()==='connected')console.log(Date.now(),'connected')});
  const open=()=>page.goto(base+'/?session=web111',{timeout:60000});
  await open();
  if(name==='dialogs'||name==='stats') await page.waitForFunction(()=>!!window.stream?.onmessage);
  await scenarios[name]({data,page,posts,open,locale});
  assert.deepEqual(errors,[]);
  if(name!=='dialogs') assert.deepEqual(posts,[]);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.close();
  console.log('PASS',name,locale,width);
}
try {
  for(const name of process.argv[2]?[process.argv[2]]:Object.keys(scenarios)) {
    for(const config of [['en',1440,'dark'],['zh-CN',390,'light'],['zh-TW',320,'dark']]) await run(name,...config);
  }
} finally {await browser.close();}
