import {api,ask,cmd,make,f,stats,cwd,detail} from './api.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
await api('cwd/validate',{cwd});
const rows=fs.readFileSync(f.usage.file,'utf8').trim().split('\n').map(s=>JSON.parse(s));const id=rows[0].id=randomUUID();const original=rows.at(-1);
const usage=total=>({...original.usage,cost:{...original.usage.cost,total,totalFromProvider:true}});
const append=entry=>rows.push({id:randomUUID().slice(0,8),parentId:rows.at(-1).id,timestamp:new Date().toISOString(),...entry});
append({type:'message',message:{role:'toolResult',toolName:'meter',toolCallId:'history',isError:false,content:[{type:'text',text:'test'}],timestamp:Date.now(),usage:usage(4)}});
append({type:'branch_summary',summary:'test',fromId:original.id,usage:usage(3)});
append({type:'compaction',firstKeptEntryId:original.id,tokensBefore:100,summary:'test',usage:usage(2)});
fs.writeFileSync(cwd+'/.pi/sessions/'+id+'.jsonl',rows.map(r=>JSON.stringify(r)).join('\n')+'\n',{flag:'wx'});
const pair=await stats(id);console.log('history',id,'messages visible',(await detail(id)).context.messages.length,'sum',pair);assert.deepEqual(pair,[9.75,'mixed']);
const read=await make('joint',['read']);await cmd(read,'set_auto_compaction',{enabled:false});const wide=cwd+'/会議　メモ.md';
fs.renameSync(wide,wide+'.hold');try{const msgs=await ask(read,'readspace');console.log('wide fallback',msgs.at(-2).content[0].text);assert.equal(msgs.at(-2).content[0].text,'ASCII_MARKER')}finally{fs.renameSync(wide+'.hold',wide)}
const at=cwd+'/@types/a.ts';fs.renameSync(at,at+'.hold');try{const msgs=await ask(read,'readat');console.log('missing @',msgs.at(-2).isError,msgs.at(-2).content[0].text.slice(0,110))}finally{fs.renameSync(at+'.hold',at)}
