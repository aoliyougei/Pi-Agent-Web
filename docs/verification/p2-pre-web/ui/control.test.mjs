import assert from 'node:assert/strict';
import test from 'node:test';
const load = () => import('./control.mjs');
for (const mode of ['before','after','delay']) test(`one-shot ${mode}`, async () => {
  const {gate} = await load();
  const calls = [];
  const rule = gate('s1',mode,'approval');
  function route(sid, type) {
    return {request:()=>({url:()=>`http://127.0.0.1/api/agent/${sid}?cwd=test`, method:()=> 'POST',postDataJSON:()=>({type})}),
      continue:async()=>calls.push('pass'), abort:async()=>calls.push('abort'),
      fetch:async o=>{assert.equal(o.maxRetries,0);assert.equal(o.maxRedirects,0);calls.push('post');return {status:()=>200}},
      fulfill:async o=>{assert.equal(o.response.status(),200);calls.push('deliver')}};
  }
  await rule.handle(route('s2','extension_ui_response'));
  await rule.handle(route('s1','get_state'));
  const p = rule.handle(route('s1','extension_ui_response'));
  const row = await rule.hit;
  assert.equal(row.status,mode==='before'?null:200);
  await rule.handle(route('s1','extension_ui_response'));
  assert.deepEqual(calls,['pass','pass',...(mode==='before'?[]:['post']),'pass']);
  rule.release(); await p;
  assert.equal(calls.at(-1), mode==='delay'?'deliver':'abort');
});
for (const kind of ['state','full','detail']) test(`match only ${kind}`,async()=>{
  const {gate}=await load(); const g=gate('s1','delay',kind); let passes=0;
  const route=path=>({request:()=>({url:()=>`http://127.0.0.1/api/sessions/${path}`,method:()=> 'GET'}),continue:()=>passes++,fetch:async()=>({status:()=>200}),fulfill:()=>{}});
  const paths={state:'s1/state?cwd=x',full:'s1/state?cwd=x&pendingExtensionUi=full',detail:'s1?tail=1'};
  for(const [k,p] of Object.entries(paths)) if(k!==kind) await g.handle(route(p));
  assert.equal(passes,2);const delivery=g.handle(route(paths[kind]));assert.equal((await g.hit).status,200);g.release();await delivery;
});
