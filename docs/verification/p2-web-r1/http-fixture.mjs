// Run only in the network-isolated installed Web container, outside /opt.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { once } from 'node:events';
const token = readFileSync(process.env.PI_AGENT_RPC_TOKEN_FILE, 'utf8');
const cwd = '/tmp/r1-home';
const version = { protocolVersion: 1, piVersion: '1.11.0', serverVersion: '0.6.0',
  piRevision: '968e93846beaa5c881d32ed95dd8b7be072e323f',
  capabilities: ['extension-ui','custom-ui','remote-files','subagents','session-locks','project-session-discovery'] };
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (req.headers.authorization !== `Bearer ${token}` || req.headers['x-pi-agent-protocol'] !== '1') {
    res.writeHead(401).end(); return;
  }
  const json = value => res.writeHead(200, {'content-type':'application/json'}).end(JSON.stringify(value));
  switch (url.pathname) {
    case '/internal/v1/version': return json(version);
    case '/internal/v1/api/sessions/web111/state':
      if (url.searchParams.get('cwd') !== cwd || url.searchParams.get('pendingExtensionUi') !== 'full') return res.writeHead(400).end();
      return json({ running: true, state: { pendingExtensionUi: [] } });
    case '/internal/v1/api/cwd/validate': return json({cwd, projectKey: cwd, projectRoot: cwd});
    case '/internal/v1/api/home': return json({home: cwd});
    case '/internal/v1/api/models': return json({models: {}, modelList: []});
    case '/internal/v1/api/sessions': return json({sessions: [], runningSessionIds: []});
    case '/internal/v1/api/agent/running': return json({runningSessionIds: []});
    case '/internal/v1/api/subagents/profiles': return json({profiles: []});
    default: return json({});
  }
});
server.listen(8080, '127.0.0.1');
await once(server, 'listening');
const upstream = 'http://127.0.0.1:8080/internal/v1/version';
const base = 'http://127.0.0.1:30141/api/';
const direct = await fetch(upstream, {headers: {authorization: `Bearer ${token}`, 'x-pi-agent-protocol':'1'}});
const web = await fetch(base + 'agent/version');
const full = await fetch(base + 'sessions/web111/state?cwd=%2Ftmp%2Fr1-home&pendingExtensionUi=full');
const statuses = [direct, web, await fetch(base + 'health/live'), await fetch(base + 'health/ready'),
  await fetch(upstream, {headers: {'x-pi-agent-protocol':'1'}}), full].map(r => r.status);
console.log(JSON.stringify({at: new Date(), source: 'fixture', statuses, fullCache: full.headers.get('cache-control')}));
assert.deepEqual(statuses, [200,200,200,200,401,200]);
assert.deepEqual(await direct.json(), version);
assert.deepEqual(await web.json(), version);
assert.match(full.headers.get('cache-control') ?? '', /no-store/);
assert.deepEqual((await full.json()).state.pendingExtensionUi, []);
console.log(JSON.stringify({result:'PASS', source:'fixture', version}));
