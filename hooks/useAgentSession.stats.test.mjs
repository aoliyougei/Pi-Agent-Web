import assert from 'node:assert/strict';
import test from 'node:test';
import {createJiti} from 'jiti';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const {useAgentSession}=await createJiti(import.meta.url,{tsconfigPaths:true}).import('./useAgentSession.ts');
test('duplicate usage events coalesce and an old command cannot revert a regrouped snapshot',async t=>{
  let hook,mount,reads=0,opened=0;
  const delayed=Promise.withResolvers(), started=Promise.withResolvers(),writes=[];
  const useState=React.useState;
  t.mock.method(React,'useState',initial=>{
    const [v,set]=useState(initial);
    return [v,x=>{if(x?.usageBreakdown) writes.push(x); set(x);}];
  });
  t.mock.method(React,'useEffect',fn=>{if(String(fn).includes('sessionHookMountedRef.current = true')) mount=fn;});
  const row={usageCount:1,input:1,output:0,cacheRead:0,cacheWrite:0,totalTokens:1,cost:0,costSource:'provider',missingCostCount:0};
  const stats=purpose=>({sessionId:'s',cost:0,tokens:{input:1,output:0,cacheRead:0,cacheWrite:0,total:1},usageBreakdown:{scope:'session_file_all_entries',costCoverage:{knownCount:1,missingCount:0},byPurpose:[{...row,purpose}],byModel:[{...row,unattributed:true}]}});
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    if(init?.method==='POST'){started.resolve();return delayed.promise;}
    if(url.endsWith('/state')) return Response.json({running:false});
    reads++;
    return Response.json({sessionId:'s',context:{messages:[]},stats:stats(reads===1?'conversation':'cache_warm')});
  });
  function Session(){hook=useAgentSession({session:{id:'s'},onSessionStatsPanelOpen:()=>opened++});return null;}
  renderToStaticMarkup(React.createElement(Session));const cleanup=mount();
  await new Promise(setImmediate);
  const command=hook.handleBuiltinSlashCommand('/session');await started.promise;
  for(let i=0;i<5;i++)hook.handleAgentEventRef.current({type:'entry_appended',entry:{type:'usage',id:'u'}});
  await new Promise(setImmediate);
  delayed.resolve(Response.json({success:true,data:stats('conversation')}));await command;
  cleanup();
  assert.equal(reads,2);
  assert.equal(opened,1,'explicit /session still opens the latest snapshot');
  assert.equal(writes.at(-1)?.usageBreakdown.byPurpose[0].purpose,'cache_warm');
});
