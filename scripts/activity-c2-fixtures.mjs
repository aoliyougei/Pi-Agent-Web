// Docker-only. Loopback peers in a disposable shared network namespace.
import {mkdir,writeFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
const old=process.argv.includes('--old');
const token=await (await fetch('http://127.0.0.1:38761')).text();
const cwd='/tmp/activity-project', dir=cwd+'/.pi/sessions', agent='/tmp/activity-agent';
await mkdir(dir,{recursive:true}); await mkdir(agent,{recursive:true});
await writeFile('/tmp/key',token,{mode:0o400});
await writeFile(agent+'/settings.json',JSON.stringify({defaultProvider:'joint',defaultModel:'echo',sessionDir:'.pi/sessions'}));
await writeFile(agent+'/models.json',JSON.stringify({providers:{joint:{baseUrl:'http://127.0.0.1:38083/v1',api:'openai-completions',apiKey:'local',models:[{id:'echo',name:'Echo',input:['text'],reasoning:false,contextWindow:65536,maxTokens:1024,cost:{input:0,output:0,cacheRead:0,cacheWrite:0}}]}}}));
if(!old)createServer(async(req,res)=>{for await(const chunk of req)void chunk;
res.writeHead(200,{'Content-Type':'text/event-stream'});
for(const [delta,finish_reason] of [[{role:'assistant',content:'C2 joint reply'},null],[{},'stop']])res.write(`data: ${JSON.stringify({id:'joint',object:'chat.completion.chunk',model:'echo',choices:[{index:0,delta,finish_reason}]})}\n\n`);
res.end('data: [DONE]\n\n');}).listen(38083,'127.0.0.1');
for(const id of ['activity','empty','partial','top','oversize','chat','remote','large']){
 const timestamp=new Date().toISOString();const file=dir+'/'+id+'.jsonl';
 const rows=[{type:'session',id,cwd,timestamp,version:3}];
 let parentId=null;
 function add(entry){const key='e'+rows.length;rows.push({id:key,parentId,timestamp,...entry});parentId=key;}
 const message=m=>add({type:'message',message:{timestamp:Date.now(),...m}});
 const answer=content=>message({role:'assistant',content,api:'openai-completions',provider:'joint',model:'echo',stopReason:'stop',usage:{input:10,output:5,cacheRead:0,cacheWrite:0,totalTokens:15,cost:{input:0,output:0,cacheRead:0,cacheWrite:0,total:0}}});
 add({type:'model_change',provider:'joint',modelId:'echo'});
 message({role:'user',content:'Fixture '+id});answer([{type:'text',text:'Seed '+id}]);
 function tool(name,path,error){const key='t'+rows.length;answer([{type:'toolCall',id:key,name,arguments:{path}}]);if(error!==undefined)message({role:'toolResult',toolName:name,toolCallId:key,isError:error,content:[{type:'text',text:'private-fixture-output'}]});}
 if(id==='activity'||id==='partial') {tool('read','a.ts',false);tool('read','./a.ts',true);tool('write','b.ts',false);tool('edit','a.ts');tool('docker_container_exec','secret',false);tool('', 'missing');}
 if(id==='remote')for(const target of ['test-a','test-b']){add({type:'custom',customType:'pi-ssh-remote-state',data:{version:2,target,remotePlatform:'unix',remoteCwd:'/srv',remoteHome:'/home',remoteShell:'bash'}});tool('read','same',false);}
 if(id==='top')for(let i=0;i<102;i++){tool('read','file'+i,false);tool('ext'+i,'none',false);}
 await writeFile(file,rows.map(r=>JSON.stringify(r)+'\n').join(''));
 if(id==='partial')await appendFile(file,'{broken}\n');
 if(id==='oversize'||id==='large'){
 const line=JSON.stringify({type:'custom',customType:'filler',data:'x'.repeat(id==='large'?1024*1024:4194304)})+'\n';
 for(let i=0;i<(id==='large'?98:1);i++)await appendFile(file,line);
 }
}
const child=spawn('pi-agent-rpc',[],{stdio:'inherit',env:{...process.env,HOME:'/tmp',PI_CODING_AGENT_DIR:agent,PI_AGENT_RPC_TOKEN_FILE:'/tmp/key',PI_AGENT_RPC_HOST:'127.0.0.1',PI_AGENT_RPC_PORT:old?'38084':'8080'}});
child.on('exit',code=>process.exit(code??1));
