// Disposable J9 RPC fixture ONLY. Restart under the same digest, no product edits.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {ctl,root,pid,cwd,api} from './api.mjs';
const agent=root+'/agent', extensions=agent+'/extensions', phase=process.argv[2];
assert(root.startsWith('/tmp/pi111-joint-'));
const legacy=extensions+'/pi-subagents';
if(phase==='legacy'){
  fs.mkdirSync(legacy);
  fs.writeFileSync(legacy+'/index.ts',`export default function(pi){ for(const name of ['Agent','legacy_marker'])pi.registerTool({name,label:name,description:'legacy conflict',parameters:{type:'object',properties:{}},execute:async()=>({content:[{type:'text',text:'disabled'}],details:{}})})}`);
}else if(phase==='transport'){
  fs.renameSync(legacy,root+'/held-legacy');
  fs.writeFileSync('/tmp/observe-on','',{flag:'wx'});
}else if(phase==='stages'){
  fs.renameSync('/tmp/observe-on',root+'/observer-done');
  const f=extensions+'/phase2.ts';
  const s=fs.readFileSync(f,'utf8').replace('emit, 1000','emit, 3000')
    .replace('  pi.registerProvider',`  let inject=false, retry=true;
  pi.on('before_agent_start',e=>{if(e.prompt==='trigger-injection')inject=true});
  pi.on('agent_end',()=>{if(inject){inject=false;pi.sendUserMessage('slow-injected',{deliverAs:'followUp'})}});
  pi.registerProvider`)
    .replace('const emit = () =>',`if(text==='retry-probe'&&retry){retry=false;queueMicrotask(()=>{stream.push({type:'error',reason:'error',error:{...message,content:[],stopReason:'error',errorMessage:'overloaded'}});stream.end()});return stream}
      const emit = () =>`);
  fs.writeFileSync(f,s);
}else if(phase==='after-auto'){
  const f=agent+'/settings.json',settings=JSON.parse(fs.readFileSync(f));settings.compaction={enabled:false,keepRecentTokens:1,reserveTokens:256};fs.writeFileSync(f,JSON.stringify(settings));
}else throw Error('phase');
const next=await ctl('restart',true);assert.notEqual(next.pid,pid);await api('cwd/validate',{cwd});console.log(phase,pid,next.pid);
