import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
export function windows({log,phase,open,make,cmd,wait,send,api,q,detail,state}){
 return {
 async passive(){
  const id='p2-mixed';assert.equal((await state(id)).running,false);
  const p=await open(id);await p.btn.waitFor();await p.btn.click();
  const b=p.locator('[data-usage-breakdown]');await b.locator('> summary').click();await b.locator('details').first().waitFor();
  await b.locator('button').last().click();assert.equal(await b.locator('details').count(),6);await p.btn.click();
  await p.locator('.model-selector.is-toolbar > button:visible').first().click();await p.locator('[data-model-details][aria-label*="phase2 /"]').click();await p.locator('[data-model-pricing]').waitFor();await p.keyboard.press('Escape');await p.keyboard.press('Escape');
  const full=await api('sessions/'+id+'/state'+q+'&pendingExtensionUi=full');assert.equal(full.running,false);assert.equal(p.posts.length,0);assert.deepEqual(p.errors,[]);log({id,posts:p.posts,reads:p.reads,fullRunning:full.running});
 },
 async delta(){
  const id=await make(),p=await open(id);await p.getByText('echo:seed',{exact:true}).first().waitFor();await wait(()=>p.posts.some(x=>x.type==='get_tools'));await sleep(400);
  await phase('seed');const n=p.reads.length;await send(p,'delta-control');await wait(()=>p.ev.some(x=>x.event==='prompt_done'));await sleep(750);
  const deltas=p.ev.filter(x=>x.delta==='text_delta');const reads=p.reads.slice(n);const tails=reads.filter(x=>x.tail==='1').length;
  log({id,events:p.ev,deltaCount:deltas.length,reads,tails,posts:p.posts,errors:p.errors});assert.equal(deltas.length,120);assert.equal(new Set(deltas.map(e=>e.id)).size,120);assert.equal(tails,0);assert.ok(reads.filter(r=>r.path===id).length<10);assert.deepEqual(p.errors,[]);
  await phase('stream');assert.equal((await detail(id)).context.messages.at(-1).content[0].text,'x'.repeat(120));
 },
 async activeStats(){const id=await make();await phase('made');const result=await cmd(id,'get_session_stats');assert.equal(result.data.tokens.total,2);await phase('stats');const current=await state(id);assert.equal(current.running,true);await api('sessions/'+id+'/state'+q+'&pendingExtensionUi=full');await phase('states');log({id,total:result.data.tokens.total})}
 };
}
