import assert from 'node:assert/strict';
import test, {mock,after} from 'node:test';
import {createJiti} from 'jiti';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const jiti=createJiti(import.meta.url,{tsconfigPaths:true});
const {useAgentSession}=await jiti.import('./useAgentSession.ts');
const {PendingDialogs,readPendingDialogs}=await jiti.import('../lib/pending-extension-ui.ts');
const a={id:'a',method:'input',type:'extension_ui_request',title:'A'};
const state=pendingExtensionUi=>({running:true,state:{pendingExtensionUi}});
const tick=()=>new Promise(setImmediate);
let capture;
const useState=React.useState;
mock.method(React,'useState',initial=>{
  const [v,set]=useState(initial);
  const views=capture.views;
  return [v,x=>{if(x && typeof x.count==='number' && 'current' in x) views.push(x);set(x);}];
});
mock.method(React,'useEffect',fn=>{if(String(fn).includes('sessionHookMountedRef.current = true')) capture.start=fn;});
after(()=>mock.restoreAll());
function mount(t,send){
  let hook;
  const views=[];
  capture={views};
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    if(init?.method==='POST' && JSON.parse(init.body).type==='get_tools') return Response.json({success:true,data:[]});
    if(url.includes('/state') || url==='/api/agent/s' || init?.method==='POST') return send(url,init);
    return Response.json({sessionId:'s',context:{messages:[]}});
  });
  function Session(){hook=useAgentSession({session:{id:'s'}});return null;}
  renderToStaticMarkup(React.createElement(Session));
  t.after(capture.start());
  return {hook,views,emit:hook.handleAgentEventRef.current};
}
test('evidence must cover the latest observed request; replay of a completed request never opens',async t=>{
  const old=Promise.withResolvers();let reads=0;
  const {emit,views}=mount(t,async()=>{
    reads++;
    if(reads===2)return old.promise;
    return Response.json(state(reads===1?[]:[{id:'b',method:'input'}]));
  });
  await tick();emit({type:'connected'},true,2);await tick();
  emit(a,true,2);emit({...a,id:'b'},true,2);await tick();
  old.resolve(Response.json(state([])));await tick();
  assert.equal(views.some(v=>v.current?.id==='a'),false);
  assert.equal(views.at(-1)?.current?.id,'b');
  assert.equal(reads,3);
});
test('first restored connection checks replay even without cursor; new full body never steals focus',async t=>{
  const views=[];const full=Promise.withResolvers();let checks=0;
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.includes('=full'))return full.promise;
    checks++;return Response.json(state(checks===1?[]:[{...a,id:'b'},{...a,id:'c'}]));
  });
  const q=new PendingDialogs(v=>views.push(v));
  await q.begin('s')(state([]));q.connect('s',false,1);q.observe(a,'s');await tick();
  assert.equal(views.some(v=>v.current),false);
  assert.equal(checks,1);
  const b={...a,id:'b'},c={...a,id:'c'};
  const pending=q.begin('s')(state([b,c]));
  q.observe(c);
  full.resolve(Response.json(state([b,c])));await pending;
  assert.equal(views.at(-1).current.id,'c');
  q.reset();
});

for(const type of ['prompt_done','agent_settled','agent_end'])test(`${type} reconciles even when idle, without closing a live sibling`,async t=>{
  const b={...a,id:'b'};let reads=0;
  const {emit,views}=mount(t,async()=>Response.json(reads++ ? state([b]) : {running:false}));
  await tick();emit(a);emit(b);emit({type});emit({type});await tick();
  assert.equal(views.at(-1).current?.id,'b');assert.equal(reads,2);
});

test('first connection supersedes an old pending read even without cursor',async t=>{
  const views=[];const q=new PendingDialogs(v=>views.push(v));
  t.mock.method(globalThis,'fetch',async()=>Response.json(state([])));
  q.observe(a);const old=q.begin('s');q.connect('s',false,1);await tick();await old(state([a]));
  assert.equal(views.at(-1).current,null);q.reset();
});

test('a delayed full body never becomes actionable until a fresh matching summary',async t=>{
  const result=Promise.withResolvers(),views=[],calls=[];const q=new PendingDialogs(v=>views.push(v));
  t.mock.method(globalThis,'fetch',async url=>{calls.push(url);return url.includes('=full')?Response.json(state([a])):result.promise});
  const task=q.begin('s')(state([a]));await tick();
  assert.ok(!views.some(v=>v.current));result.resolve(Response.json(state([])));await task;
  assert.ok(!views.some(v=>v.current));assert.equal(calls.length,2);q.reset();
});

test('failed post-full check is unknown, not a retry loop or a usable approval',async t=>{
  const views=[];let reads=0;const q=new PendingDialogs(v=>views.push(v));
  t.mock.method(globalThis,'fetch',async()=>++reads===1?Response.json(state([a])):Response.json({},{status:503}));
  await q.begin('s')(state([a]));await tick();assert.equal(reads,2);assert.equal(views.at(-1).failed,true);assert.equal(views.at(-1).current,null);q.reset();
});

test('failed terminal reconciliation blocks actions but keeps the form mounted until rechecked',async t=>{
  const views=[];let posts=0;const q=new PendingDialogs(v=>views.push(v));
  t.mock.method(globalThis,'fetch',async(url,init)=>{if(init?.method==='POST')posts++;return Response.json({},{status:503})});
  q.observe(a);q.reconcile('s');await tick();await q.submit('s',a,{value:'fixture'});
  assert.equal(posts,0);assert.equal(views.at(-1).current,a);assert.ok(views.at(-1).failed);
  await q.begin('s')(state([a]));assert.equal(views.at(-1).current,a);assert.equal(views.at(-1).failed,false);q.reset();
});

test('command idle fallback reconciles a dialog even without prompt_done',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let idle=false;
  const {emit,views}=mount(t,async url=>{
    if(url==='/api/agent/s') idle=true;
    return Response.json(idle?state([]):{running:true,state:{isPromptRunning:true}});
  });
  await tick();emit(a);assert.equal(views.at(-1).current,a);
  t.mock.timers.tick(801);await tick();await tick();assert.equal(views.at(-1).current,null);
});

test('a contradictory full snapshot does not retire a still-live ID or accept a changed deadline',async t=>{
  const views=[],q=new PendingDialogs(v=>views.push(v));
  const row={...a,expiresAt:Date.now()+60000};let bodies=[];
  t.mock.method(globalThis,'fetch',async url=>Response.json(state(url.includes('=full')?bodies:[row])));
  t.after(()=>q.reset());
  for(const full of [[],[{...row,expiresAt:row.expiresAt+1}],[row]]){
    bodies=full;await q.begin('s')(state([row]));
    assert.equal(views.at(-1).failed,full[0]!==row);assert.equal(!!views.at(-1).current,full[0]===row);
  }
});

test('get_state from the tools panel reconciles pending requests without a second command',async t=>{
  const {emit,views,hook}=mount(t,async(url,init)=>{
    if(init?.method==='POST')return Response.json({success:true,data:{pendingExtensionUi:[]}});
    return Response.json({running:false});
  });
  await tick();emit(a);await hook.handleToolPresetChange('default');await tick();
  assert.equal(views.at(-1).current,null);
});

test('lost response never auto-approves twice, and stale or invalid actions cannot submit',async t=>{
  const lost=Promise.withResolvers();let posts=0,checks=0;
  const {hook,emit,views}=mount(t,async(url,init)=>{
    if(init?.method==='POST'){posts++;return lost.promise;}
    return Response.json(checks++ ? state([{id:'a',method:'input'}]) : {running:false});
  });
  await tick();emit(a);
  const respond=hook.respondToExtensionUi;
  const submit=()=>respond(a,{value:'fixture'});
  const tasks=[submit(),submit()];await tick();
  lost.resolve(Response.json({}, {status:500}));await Promise.all(tasks);await tick();
  assert.equal(posts,1);
  assert.equal(checks,2);
  assert.equal(views.at(-1).uncertain,true);
  assert.equal(views.at(-1).current.id,'a');
  await respond(a,{confirmed:true});
  const expired={...a,id:'b',expiresAt:Date.now()-1};emit(expired);await respond(expired,{value:''});
  assert.equal(posts,1);
});

test('another client finishing during submission wins over a late HTTP failure',async t=>{
  const lost=Promise.withResolvers();let posts=0;
  const {hook,emit,views}=mount(t,async(url,init)=>{
    if(init?.method==='POST'){posts++;return lost.promise;}
    return Response.json({running:false});
  });
  await tick();emit(a);const task=hook.respondToExtensionUi(a,{value:'fixture'});
  await tick();emit({type:'connected'},true,2);await tick();
  lost.resolve(Response.json({}, {status:409}));await task;await tick();
  emit(a,true,2);await tick();
  assert.equal(posts,1);
  assert.equal(views.at(-1).current,null);
  assert.ok(!views.at(-1).uncertain);
});

test('a previously shown request returning after its sibling does not ring twice',async t=>{
  const views=[];
  const q=new PendingDialogs(v=>views.push(v));
  const b={...a,id:'b'};
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    if(init?.method==='POST') return JSON.parse(init.body).id==='a' ? Response.json({},{status:500}) : Response.json({success:true,data:null});
    return Response.json(state([a,b]));
  });
  q.observe(a);q.observe(b);
  await q.submit('s',a,{value:''});await tick();
  assert.equal(views.at(-1).current.id,'b');
  await q.submit('s',b,{cancelled:true});
  assert.equal(views.at(-1).current.id,'a');
  const switches=views.filter((v,i)=>v.current?.id!==views[i-1]?.current?.id);
  assert.deepEqual(switches.filter(v=>v.announce).map(v=>v.current.id),['a','b']);
  q.reset();
});

test('a missed abort clears an open dialog on the agent_end state read',async t=>{
  const {views,emit}=mount(t,async()=>Response.json({running:false}));
  await tick();emit({type:'agent_start'});emit(a);
  assert.equal(views.at(-1).current.id,'a');
  emit({type:'agent_end'});await tick();
  assert.equal(views.at(-1).current,null);
});

test('late full cannot resurrect ended requests or update an unmounted session',async t=>{
  for (const reset of [false,true]) {
    const full=Promise.withResolvers(),views=[];
    const q=new PendingDialogs(v=>views.push(v));
    t.mock.method(globalThis,'fetch',async(url,init)=>{
      assert.match(url,/pendingExtensionUi=full/);assert.equal(init.cache,'no-store');return full.promise;
    });
    const apply=q.begin('s');
    const pending=apply(state([{id:'a',method:'input'}]));await tick();
    if(reset) q.reset();else await q.begin('s')(state([]));
    full.resolve(Response.json(state([a])));await pending;
    assert.equal(views.some(v=>v.current),false);
  }
});
test('no runtime, legacy, invalid projection and failed full reads remain distinct',async t=>{
  const views=[];let reads=0;
  t.mock.method(globalThis,'fetch',async()=>{reads++;return Response.json(state(undefined));});
  const q=new PendingDialogs(v=>views.push(v));
  q.observe(a);
  await q.begin('s')(state(undefined));assert.equal(views.at(-1).current.id,'a');
  await q.begin('s')(state(null));assert.equal(views.at(-1).failed,true);
  await q.begin('s')({running:false});assert.equal(views.at(-1).current,null);
  assert.equal(reads,0);
  await assert.rejects(readPendingDialogs('s',new AbortController().signal));
  q.reset();
});
