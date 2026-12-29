// Disposable, network-none RPC container only. Adapt the Web repository's pi140 fixture, never the installed RPC.
import {readFile,writeFile,copyFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
process.chdir('/tmp/joint');
await copyFile('fixtures/pi140/phase2.ts.txt','phase2.ts');
let s=await readFile('pi140-joint-rpc.mjs','utf8');
function sub(a,b){assert.ok(s.includes(a),a);s=s.replace(a,()=>b)}
sub('pi140-joint-','pi111-joint-');
sub('let gated = false',`const agent=process.env.PI_CODING_AGENT_DIR;
const cfg=JSON.parse(await readFile(agent+'/models.json'));
const http=cfg.providers.joint;
http.apiKey='JOINT_LOCAL_KEY'; process.env.JOINT_LOCAL_KEY=randomBytes(24).toString('hex');
cfg.providers.openrouter={...http,models:[{...http.models[0],id:'local-account',name:'Local billing',cost:{input:1000,output:2000,cacheRead:0,cacheWrite:0}}]};
await writeFile(agent+'/models.json', JSON.stringify(cfg));
const received=[];
let gated = false`);
sub('const choice =',`const test = text.trim();
    const calls = {badjson:['meter','{"arg":"<script>bad</script>"'],badschema:['meter','{"arg":"not-integer"}'],validmeter:['meter','{"arg":2}'],
      readat:['read',JSON.stringify({path:'@types/a.ts'})],readspace:['read',JSON.stringify({path:'会議　メモ.md'})],readnormal:['read',JSON.stringify({path:'会議 メモ.md'})],readplain:['read',JSON.stringify({path:'types/a.ts'})]};
    const call = body.messages.at(-1).role==='user' && calls[test];
    const parts={upstream_inference_prompt_cost:0.6,upstream_inference_completions_cost:0.3};
    const billing={bill:{cost:0.125,is_byok:false},zero:{cost:0,is_byok:false},negative:{cost:-1,is_byok:false},badnum:{cost:'abc',is_byok:false},
      byok:{cost:0.1,is_byok:true,cost_details:{...parts,upstream_inference_cost:0.7}},
      nulltotal:{cost:0.1,is_byok:true,cost_details:{...parts,upstream_inference_cost:null}},
      omitted:{cost:0.1,is_byok:true,cost_details:parts},incomplete:{cost:0.1,is_byok:true,cost_details:{upstream_inference_cost:null,upstream_inference_prompt_cost:0.6}}};
    const accounting = billing[test] ?? {};
    received.push({model:body.model,scenario:call || billing[test] ? test : 'other',accounting});
    const choice =`);
sub("    res.writeHead(200,",`    if(call) choice.delta={role:'assistant',tool_calls:[{index:0,id:'tc-'+test,type:'function',function:{name:call[0],arguments:call[1].slice(0,3)}}]};
    res.writeHead(200,`);
sub('    res.end(\x60data:',`    if(call) res.write('data: '+JSON.stringify({id:'joint',object:'chat.completion.chunk',choices:[{index:0,delta:{tool_calls:[{index:0,function:{arguments:call[1].slice(3)}}]},finish_reason:null}]})+'\\n\\n');
    res.end(\x60data:`);
sub("finish_reason: 'stop'", "finish_reason: call?'tool_calls':'stop'");sub('total_tokens: 12','total_tokens: 12,...accounting');
sub('const fixtures = {};',`const b=root+'/B';await mkdir(b);await mkdir(cwd+'/@types');await mkdir(cwd+'/types');
for(const [file,text] of Object.entries({'@types/a.ts':'AT_MARKER','types/a.ts':'PLAIN_MARKER','会議　メモ.md':'WIDE_MARKER','会議 メモ.md':'ASCII_MARKER'}))await writeFile(cwd+'/'+file,text);
await writeFile(agent+'/extensions/meter.ts',\x60import {appendFileSync} from 'node:fs';export default function(pi){pi.registerTool({name:'meter',label:'meter',description:'count execution',parameters:{type:'object',properties:{arg:{type:'integer'}},required:['arg']},defaultActive:false,execute:async()=>{appendFileSync('\x24{root}/count','x');return {content:[{type:'text',text:'meter ok'}],details:{}}}})}\x60);
await writeFile(root+'/count','');
const fixtures = {};`);
sub("['global', undefined]", "['global', undefined], ['copy',['read']], ['cancel',['read']], ['usage',[]], ['duplicate',[]], ['auto',['read']]");
sub('  fixtures[name] =',`  if(name==='usage') {manager.appendUsage('cache_warm','joint','echo',{...usage,cost:{...usage.cost,total:0.75,totalFromProvider:true}});}
  fixtures[name] =`);
sub('let child;',`await mkdir(b+'/.pi/sessions',{recursive:true});
await writeFile(b+'/.pi/sessions/b.jsonl',(await readFile(fixtures.none.file,'utf8')).replaceAll(cwd,b).replaceAll(fixtures.none.id,randomBytes(16).toString('hex')));
let child;`);
sub('await start();\nconst trace',`await start();
const once=createServer((req,res)=>{once.close();res.end(token)});once.listen(8086,'127.0.0.1');
const trace`);
sub('return json({ root, cwd, fixtures });',`return json({ root, cwd, b, fixtures,pid:child.pid });
    if(url.pathname==='/meter')return json({executions:(await readFile(root+'/count')).length,received});
    if(url.pathname==='/collision' && req.method==='POST'){await writeFile(root+'/agent/sessions/global-fixture/duplicate.jsonl',await readFile(fixtures.duplicate.file));return json({ok:true})}
    if(url.pathname==='/auto' && req.method==='POST'){const path=agent+'/settings.json';const settings=JSON.parse(await readFile(path)); settings.compaction={enabled:true,reserveTokens:8191,keepRecentTokens:1};await writeFile(path,JSON.stringify(settings));return json({ok:true})}`);
sub('return json({ restarted: true });','return json({ restarted: true,pid:child.pid });');
sub('trace.push({ url:',`trace.push({ at: Date.now(), url:`);
sub('const headers = { authorization: \x60Bearer ${token}\x60 };',`const headers = { authorization: req.headers.authorization || '' };`);
// The browser restore check runs after remaining.mjs has compacted the explicit fixture.
sub(".listen(8081, '0.0.0.0'", ".listen(8081, '127.0.0.1'");
await writeFile('run.mjs',s);
for(const name of ['web','remaining','browser']){
 let raw=await readFile('pi140-joint-'+name+'.mjs','utf8');
 if(name==='browser')raw=raw.replaceAll('`seed-${name}`',`(name==='explicit'?'echo:after refreshed compaction':'echo:remaining reconnect none')`);
 await writeFile(name+'.mjs',raw.replaceAll('1.4.0','1.11.0').replaceAll('0.3.0','0.4.1').replaceAll('4a080252f06caf63a525d7873c5d94d3c23887e0','968e93846beaa5c881d32ed95dd8b7be072e323f'));
}
