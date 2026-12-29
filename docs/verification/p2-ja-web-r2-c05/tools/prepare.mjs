// Docker /tmp only. Generate separate test-script copies; no installed files touched.
import fs from 'node:fs';import assert from 'node:assert/strict';
const read=f=>fs.readFileSync(f,'utf8');const write=(f,s)=>fs.writeFileSync(f,s,{flag:'wx',mode:0o600});
if(process.argv[2]==='rpc'){
 let s=read('start.mjs').replace("spawn('pi-agent-rpc',[],{stdio:'ignore',cwd:home}","spawn('pi-agent-rpc',[],{stdio:'ignore',cwd:home,env:{...process.env,NODE_OPTIONS:'--import=/tmp/observe.mjs'}}");
 assert.ok(s.includes('NODE_OPTIONS'));
 s+=`
// Signal and consume exactly one new record per boundary. No control in the product.
const cuts=()=>fs.readFileSync('/tmp/j/cuts','utf8').trim().split('\\n').map(JSON.parse);
createServer(async(req,res)=>{
 if(req.method!=='POST'||req.url!=='/cut')return res.writeHead(404).end();
 const n=cuts().length;server.kill('SIGUSR2');
 for(let i=0;i<500;i++){await new Promise(r=>setTimeout(r,10));const rows=cuts();if(rows.length===n+1)return res.end(JSON.stringify(rows[n]));}
 res.writeHead(504).end();
}).listen(8089,'127.0.0.1');`;
 write('observed.mjs',s.replace('fs.copyFileSync(`${file}.ts.txt`,',"fs.copyFileSync(file==='phase2-acceptance-extension'?'burst.txt':`${file}.ts.txt`,"));write('boot-observed.sh',read('boot.sh').replace('node start.mjs','node observed.mjs'));
 const ext=read('phase2-acceptance-extension.ts.txt');const orig='stream.push({ type: "text_delta", contentIndex: 0, delta: message.content[0].text, partial: { ...message, stopReason: "pending" } });';assert.ok(ext.includes(orig));
 write('burst.txt',ext.replace(orig,`if(text==='delta-control'){
        message.content[0].text='';
        for(let i=0;i<120;i++){
          message.content[0].text+='x';
          stream.push({type:'text_delta',contentIndex:0,delta:'x',partial:structuredClone({...message,stopReason:'pending'})});
        }
      }else ${orig}`));
}else{
 let s=read('main.mjs');
 const insert=`
Object.assign(cases,(await import('./more.mjs')).extra({api,cmd,state,detail,open,make,send,wait,counts,log,step,dialog,confirm,pending,base,cwd,q,browser}));
const cut=async()=>{const r=await fetch('http://127.0.0.1:8089/cut',{method:'POST'});assert.equal(r.status,200);return r.json()};
const phase=async tag=>log({tag,probe:await cut()});
await api('cwd/validate',{cwd});
Object.assign(cases,(await import('./windows.mjs')).windows({log,phase,open,make,cmd,wait,counts,send,api,q,detail,state,browser,base,cwd}));
`;
 s=s.replace('for(const key of process.argv.slice(2)){',insert+`for(const key of process.argv.slice(2)){\n await phase('baseline:'+key);`)
 .replace('const after=await counts(),audit=after.audit.slice(before.audit.length),req=',`await phase('end:'+key);const after=await counts(),audit=after.audit.slice(before.audit.length),req=`)
 .replace('entry:e.entry?.type,req:e.request?.id','entry:e.entry?.type,delta:e.assistantMessageEvent?.type,req:e.request?.id');
 assert.ok(s.includes('end:' )&&s.includes('baseline:'));write('observed.mjs',s);
}
