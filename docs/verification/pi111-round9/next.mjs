// Exercise a late real /state across a second run, then a third prompt.
import fs from 'node:fs';
import assert from 'node:assert/strict';
let src=fs.readFileSync('switch-settle.mjs','utf8');
function change(a,b){assert(src.includes(a));src=src.replace(a,()=>b)}
change('if(turn>1)',"if(turn===2){push({role:'assistant',content:'second-running'});return}if(turn>1)");
change('gate.resolve();await (await delivered).finished();',"await send('second');await exact('second-running').waitFor();assert.equal(turn,2);log('second started',turn);gate.resolve();await (await delivered).finished();");
change('assert.ok(!s.isStreaming&&!s.isPromptRunning);',"assert.ok(s.isStreaming&&stale);finish();await idle(a);await stop.waitFor({state:'hidden'});await exact('second-running-finished').waitFor();");
change('assert.equal(turn,2);assert.equal((await ctl', 'assert.equal(turn,3);assert.equal((await ctl');
change("assert.equal(stale,false,'settled session must not reactivate after returning');",'assert.equal(await stop.count(),0);');
fs.writeFileSync('cross.mjs',src,{flag:'wx'});process.argv.splice(2,Infinity,'late','cdp','immediate');await import('./cross.mjs');
