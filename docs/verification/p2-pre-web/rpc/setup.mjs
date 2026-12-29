// Standalone preflight only; run before starting browsers on an isolated loopback.
import {randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {copyFileSync,writeFileSync} from 'node:fs';
import {createSlowRelay} from './slow-relay.mjs';
import assert from 'node:assert/strict';
import {networkInterfaces} from 'node:os';
assert.ok(Object.values(networkInterfaces()).flat().every(n=>n.internal));
const agent=process.env.PI_CODING_AGENT_DIR;
assert.equal(agent,'/tmp/p2/agent');
const secret=randomBytes(32).toString('hex');
writeFileSync('/tmp/p2ram/secret',secret,{flag:'wx',mode:0o400});
for(const file of ['p2-display.ts','phase2-acceptance-extension.ts'])copyFileSync(file,`${agent}/extensions/${file}`);
const rates={input:1,output:2,cacheRead:0,cacheWrite:3};
const cost={...rates,imageOutput:4,tiers:[{...rates,input:5,inputTokensAbove:100}]};
writeFileSync(`${agent}/models.json`,JSON.stringify({providers:{phase2:{modelOverrides:{echo:{maxTokens:300,cost}}}}}),{flag:'wx',mode:0o600});
for(const port of [8086,8087]){
  let served=false;
  const once=createServer((req,res)=>{
    if(served||req.method!=='POST'||req.url!=='/init')return res.writeHead(404).end();
    served=true;once.close();res.setHeader('cache-control','no-store');res.end(secret);
  });
  once.listen(port,'127.0.0.1');
  setTimeout(()=>once.close(),120000).unref();
}
createSlowRelay(8080).listen(8092,'127.0.0.1');
