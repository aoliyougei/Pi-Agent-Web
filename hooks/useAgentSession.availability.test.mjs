import assert from 'node:assert/strict';
import test from 'node:test';
import {createJiti} from 'jiti';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const {useAgentSession}=await createJiti(import.meta.url,{tsconfigPaths:true}).import('./useAgentSession.ts');
test('late A cannot revive an unavailable placeholder after explicit A→B→A',async t=>{
  const old=Promise.withResolvers(), started=Promise.withResolvers();
  let mount, hook, id='a', first=true;
  const writes=[], useState=React.useState;
  t.mock.method(React,'useState',initial=>{
    const [v,set]=useState(initial);
    return [v,x=>{if(x?.status && x?.modelId) writes.push(x); set(x);}];
  });
  t.mock.method(React,'useEffect',fn=>{if(String(fn).includes('sessionHookMountedRef.current = true')) mount=fn;});
  const status=(modelId,status)=>({provider:'p',modelId,status,source:'runtime'});
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    if(init?.method==='POST') { id=JSON.parse(init.body).modelId ?? id; return Response.json({success:true,data:[]}); }
    if(url.endsWith('/state')) {started.resolve();return old.promise;}
    const modelAvailability=status(first?'router':id,'configured');first=false;
    return Response.json({sessionId:'s',context:{model:{provider:'p',modelId:'physical'},messages:[]},modelAvailability});
  });
  function Session(){ hook=useAgentSession({session:{id:'s'}});return null; }
  renderToStaticMarkup(React.createElement(Session));
  const cleanup=mount();
  await started.promise;
  await hook.handleModelChange('p','b');await hook.handleModelChange('p','a');
  old.resolve(Response.json({running:true,state:{model:{id:'a',provider:'p'},modelAvailability:status('a','unavailable')}}));
  await new Promise(setImmediate);
  cleanup();
  assert.deepEqual(writes.map(x=>[x.modelId,x.status]),[['router','configured'],['b','configured'],['a','configured']]);
});
