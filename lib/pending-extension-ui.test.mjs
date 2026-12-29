import assert from 'node:assert/strict';
import test from 'node:test';
import {createJiti} from 'jiti';
const {readPendingSummary, PendingDialogs}=await createJiti(import.meta.url).import('./pending-extension-ui.ts');
const a={type:'extension_ui_request',method:'input',id:'a',title:'A',blockedKind:'auth'};
test('summary strips bodies and only classifies the three supported methods',()=>{
  assert.equal(readPendingSummary(undefined),undefined);
  assert.deepEqual(readPendingSummary([]),[]);
  for (const bad of [null,{},[a,a],[null],[{...a,method:'custom'}],[{...a,expiresAt:'bad'}]]) assert.throws(()=>readPendingSummary(bad));
  assert.deepEqual(readPendingSummary([a,{...a,id:'b',method:'editor',prefill:'x'},{...a,id:'c',blockedKind:'other'}]),[
    {id:'a',method:'input',blockedKind:'auth'},{id:'b',method:'editor'},{id:'c',method:'input'}]);
});
const state=rows=>({running:true,state:{pendingExtensionUi:rows}});
const tick=()=>new Promise(setImmediate);
for (const phase of ['full','confirmation']) for (const live of [true,false]) {
  test(`initial connection during ${phase} only trusts a post-connect summary (live=${live})`,async t=>{
    const views=[],reads=[],held=Promise.withResolvers();
    const q=new PendingDialogs(v=>views.push(v));
    t.after(()=>q.reset());
    let connected=false;
    t.mock.method(globalThis,'fetch',async url=>{
      const full=url.includes('=full');
      reads.push(full?'full':'summary');
      const snapshot=state(!connected || live?[a]:[]);
      if(!connected && full===(phase==='full')) await held.promise;
      return Response.json(snapshot);
    });
    const mount=q.begin('s')(state([a]));await tick();
    connected=true;q.connect('s',false,1);await tick();
    held.resolve();await mount;await tick();
    assert.deepEqual(reads,phase==='full'?['full','summary']:['full','summary','summary']);
    assert.equal(views.some(v=>v.current),live);
    assert.equal(views.filter(v=>v.announce).length,live?1:0);
  });
}

for(const change of ['session','generation','terminal','sibling']) {
  test(`first connect cannot keep an obsolete full across ${change}`,async t=>{
    const held=Promise.withResolvers(),views=[];
    const q=new PendingDialogs(v=>views.push(v));
    t.after(()=>q.reset());
    const b={...a,id:'b'};
    let signal;
    t.mock.method(globalThis,'fetch',async(url,init)=>{
      if(url.includes('=full')) {signal=init.signal;await held.promise;return Response.json(state([a]));}
      return Response.json(state(change==='sibling'?[b]:[]));
    });
    const mount=q.begin('s')(state([a]));await tick();
    q.connect('s',false,1);
    if(change==='session'){q.reset();await q.begin('next')(state([]));}
    if(change==='generation')q.connect('s',true,2);
    if(change==='terminal')q.reconcile('s');
    if(change==='sibling')q.observe(b,'s');
    await tick();held.resolve();await mount;await tick();
    assert.equal(signal.aborted,true);
    assert.ok(!views.some(v=>v.current?.id==='a'));
    assert.equal(views.at(-1).current?.id,change==='sibling'?'b':undefined);
  });
}

test('request identity, not arrival, owns the dialog and its original deadline',t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:100});
  const views=[];
  const q=new PendingDialogs(v=>views.push(v));
  q.observe({...a,expiresAt:150});
  const first=views.at(-1).current;
  q.observe({...a,expiresAt:300});q.observe({...a,id:'b'});
  assert.equal(views.at(-1).current,first);
  assert.equal(views.at(-1).count,2);
  t.mock.timers.tick(51);
  assert.equal(views.at(-1).current.id,'b');
  q.observe(a);
  assert.equal(views.at(-1).count,1);
  q.reset();
});
