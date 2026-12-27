// Disposable Chromium container: run beside copies of compact.mjs and api.mjs.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
let source = readFileSync('compact.mjs','utf8');
function replace(before,after) {
  assert.ok(source.includes(before));
  source=source.replace(before,()=>after);
}
replace('const url=web',`await page.addInitScript(() => {
  window.samples=[];
  const record=(kind,data)=>window.samples.push({at:Date.now(),kind,...data});
  const Native=window.EventSource;
  window.EventSource=class extends Native {
    constructor(...args){super(...args);this.addEventListener('message',m=>{
      const e=JSON.parse(m.data);
      if(e.type.startsWith('compaction_')) record('sse',{type:e.type,id:m.lastEventId,aborted:e.aborted,error:!!e.errorMessage});
    })}
  };
  window.visible=()=>[...document.querySelectorAll('[role="alert"]')].filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility==='visible').map(el=>el.innerText.trim()).filter(Boolean);
  let prev='';
  new MutationObserver(()=>{
    const alerts=window.visible();const key=JSON.stringify(alerts);
    if(key!==prev){record('dom',{alerts});prev=key}
  }).observe(document,{subtree:true,childList:true,attributes:true,characterData:true});
});
for(const kind of ['request','response']) page.on(kind,item=>{
  const req=kind==='request'?item:item.request();
  if(req.method()!=='POST'||!req.url().endsWith('/agent/'+id))return;
  const type=req.postDataJSON().type;
  if(['compact','abort_compaction'].includes(type))console.log(Date.now(),kind,type,kind==='response'?item.status():'');
});
const url=web`);
replace('const events=[];', 'let errorText;const events=[];');
replace("if(e.type.startsWith('compaction'))events.push",`if(e.type.startsWith('compaction'))console.log(Date.now(),'witness',e.type,e.aborted,!!e.errorMessage);if(e.type==='compaction_end')errorText=e.errorMessage;if(e.type.startsWith('compaction'))events.push`);
replace("await ctl('fail',true);",`const beforeFailure=await count(), prev=events.length;
 await ctl('fail',true);`);
replace("await page.getByText('Internal error',{exact:true}).first().waitFor();",`const exact=await page.getByText('Internal error',{exact:true}).first().waitFor().then(()=>true,e=>{if(e.name!=='TimeoutError')throw e;return false});
 const flags=alerts=>({http:alerts.includes('Internal error'),sse:!!errorText&&alerts.includes(errorText),count:alerts.length});
 const read=async()=>flags(await page.evaluate(()=>window.visible()));
 const atWait=await read();await page.waitForTimeout(500);
 const visible=await read();const samples=(await page.evaluate(()=>window.samples)).map(({alerts,...sample})=>alerts?{...sample,...flags(alerts)}:sample);
 const afterFailure=await count();console.log('observation',JSON.stringify({exact,atWait,visible,samples,beforeFailure,afterFailure}));
 assert.equal(error,'internal_error');assert.equal(events[prev+1]?.[0],'compaction_end');assert.ok(errorText);assert.equal(afterFailure,beforeFailure);assert.ok(visible.http||visible.sse);`);
writeFileSync('observed.mjs',source,{flag:'wx'});
await import('./observed.mjs');
