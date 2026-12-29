import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
const [pair,version]=process.argv.slice(2);
const expected={protocolVersion:1,serverVersion:version,piVersion:'1.11.0',piRevision:'968e93846beaa5c881d32ed95dd8b7be072e323f',capabilities:['extension-ui','custom-ui','remote-files','subagents','session-locks','project-session-discovery']};
const path=process.env.PI_AGENT_RPC_TOKEN_FILE;
assert.equal(statSync(path).mode&0o777,0o400);
const url='http://127.0.0.1:8080/internal/v1/version';
const headers={authorization:`Bearer ${readFileSync(path,'utf8')}`,'x-pi-agent-protocol':'1'};
const direct=await fetch(url,{headers}), negative=await fetch(url);
assert.deepEqual([direct.status,negative.status],[200,401]);
const actual=await direct.json();assert.deepEqual(actual,expected);
for(const [index,name] of [...pair].entries()){
  const base=`http://127.0.0.1:${30141+index}/api/`;
  const web=await fetch(base+'agent/version');
  const codes=[direct,negative,web,await fetch(base+'health/live'),await fetch(base+'health/ready')].map(r=>r.status);
  console.log(JSON.stringify({at:new Date(),name,codes,actual,node:process.version,uid:process.getuid(),gid:process.getgid()}));
  assert.deepEqual(codes,[200,401,200,200,200]);assert.deepEqual(await web.json(),actual);
}
