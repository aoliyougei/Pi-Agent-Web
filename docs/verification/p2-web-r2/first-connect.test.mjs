// Run from docs/verification/p2-web-r2 against the actual candidate inputs.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createJiti} from 'jiti';
const {PendingDialogs}=await createJiti(import.meta.url,{tsconfigPaths:true}).import('../../../lib/pending-extension-ui.ts');
const tick=()=>new Promise(setImmediate);
const row={id:'d',method:'editor'};
const state=pendingExtensionUi=>({running:true,state:{pendingExtensionUi}});
for (const mode of ['live','ended']) test(`first connect during passive full: ${mode}`,async t=>{
  const held=Promise.withResolvers(),views=[],reads=[];
  const queue=new PendingDialogs(view=>views.push(view));
  t.after(()=>queue.reset());
  let connected=false;
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    const full=url.includes('=full');
    reads.push(full?'full':'summary');
    assert.equal(init.cache,'no-store');
    if(full && !connected) await held.promise;
    const live=!connected || mode==='live';
    return Response.json(state(full?[{...row,type:'extension_ui_request',title:''}]:live?[row]:[]));
  });
  const mount=queue.begin('s')(state([row]));await tick();
  connected=true;queue.connect('s',false,1);await tick();
  held.resolve();await mount;await tick();
  const fullCount=reads.filter(v=>v==='full').length;
  const shown=views.some(v=>v.current);
  console.log(JSON.stringify({mode,reads,fullCount,shown}));
  assert.equal(shown,mode==='live');
  assert.equal(fullCount,1);
  assert.equal(reads.at(-1),'summary');
});
