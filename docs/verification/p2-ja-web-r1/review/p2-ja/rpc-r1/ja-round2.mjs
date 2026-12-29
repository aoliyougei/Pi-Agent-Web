// Installed image, loopback HTTP only. Use in a network-isolated disposable container.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const root = mkdtempSync(join(tmpdir(), 'round2-'));
const agent = join(root, 'agent');
mkdirSync(agent);
const token = randomBytes(32).toString('hex');
const base = 'http://127.0.0.1:18280/internal/v1';
const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json', connection: 'close' };
writeFileSync(join(root, 'token'), token, { mode: 0o400 });
let mode = 'echo', child, blocked;
const provider = createServer(async (req, res) => {
  let raw = '';
  for await (const part of req) raw += part;
  const last = JSON.parse(raw).messages.at(-1);
  if (mode === 'gate') { blocked.resolve(); return; }
  if (mode === 'failure') { res.writeHead(400); res.end('{"error":{"message":"fixture failure"}}'); return; }
  const invoke = last.role === 'user' && JSON.stringify(last.content).includes('delegate-now') && mode === 'delegate';
  const task = mode === 'delegate' && last.role === 'user' && JSON.stringify(last.content).includes('child-probe');
  const args = { prompt: 'child-probe', description: 'fixture', run_in_background: false, model: 'joint/echo' };
  const delta = invoke ? { role: 'assistant', tool_calls: [{ index: 0, id: 'tc-agent', type: 'function', function: { name: 'Agent', arguments: JSON.stringify(args) } }] }
    : { role: 'assistant', content: task ? 'child-ok' : 'done' };
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  for (const choice of [{ index: 0, delta, finish_reason: null }, { index: 0, delta: {}, finish_reason: invoke ? 'tool_calls' : 'stop' }]) {
    res.write(`data: ${JSON.stringify({ id: 'probe', object: 'chat.completion.chunk', choices: [choice] })}\n\n`);
  }
  res.end('data: [DONE]\n\n');
});
async function request(path, value, method = value ? 'POST' : 'GET') {
  const res = await fetch(base + path, { method, headers, body: JSON.stringify(value), signal: AbortSignal.timeout(15000) });
  const body = await res.json();
  assert.equal(res.status, 200, `${path} ${body.error?.code ?? res.status}`);
  return body;
}
async function until(fn) {
  for (let i = 0; i < 200; i++) { if (await fn()) return; await delay(50); }
  throw Error('timed out');
}
async function start(probe = false) {
  child = spawn('pi-agent-rpc', [], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, HOME: root,
    ...(probe ? { NODE_OPTIONS: `--import=${new URL('./fixtures/credential-gate.mjs', import.meta.url).href}` } : {}),
    PI_CODING_AGENT_DIR: agent, PI_AGENT_RPC_TOKEN_FILE: join(root, 'token'), PI_AGENT_RPC_PORT: '18280', PI_AGENT_RPC_HOST: '127.0.0.1' } });
  await until(() => request('/version').then(() => true, () => false));
  console.log(await request('/version'));
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  const exit = once(child, 'exit');
  child.kill('SIGTERM');
  assert.deepEqual(await exit, [0, null]);
}
const make = async toolNames => (await request('/api/agent/new', { type: 'ensure_session', cwd: root, provider: 'joint', modelId: 'echo', toolNames })).sessionId;
const cmd = async (id, type, data) => (await request(`/api/agent/${id}`, { type, ...data })).data;
const toggle = enabled => request('/api/subagents/settings', { enabled }, 'PUT');
const tools = async id => (await cmd(id, 'get_tools')).filter(t => t.active).map(t => t.name);
async function check(id, enabled) {
  const active = await tools(id);
  for (const name of ['Agent', 'get_subagent_result', 'steer_subagent']) assert.equal(active.includes(name), enabled, `${name}: ${active}`);
}
async function ask(id, message) {
  await cmd(id, 'prompt', { message });
  await until(async () => { const s = await cmd(id, 'get_state'); return !s.isPromptRunning && !s.isStreaming && !s.isCompacting; });
  assert.equal((await cmd(id, 'get_last_assistant_text')).text, 'done');
}
try {
  provider.listen(0, '127.0.0.1'); await once(provider, 'listening');
  writeFileSync(join(agent, 'models.json'), JSON.stringify({ providers: { joint: { api: 'openai-completions', apiKey: randomBytes(16).toString('hex'),
    baseUrl: `http://127.0.0.1:${provider.address().port}/v1`, models: [{ id: 'echo', name: 'Echo', input: ['text'], reasoning: false,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 8192, maxTokens: 512 }] } } }), { mode: 0o600 });
  writeFileSync(join(agent, 'settings.json'), JSON.stringify({ compaction: { enabled: false, keepRecentTokens: 1 } }));
  await start();
  const id = await make(['read']);
  await check(id, false);
  await toggle(true); await cmd(id, 'reload'); await check(id, true);
  assert.deepEqual(await tools(await make([])), []);
  await check(await make(['read']), true);
  await ask(id, 'warm');
  await stop(); await start(true); await check(id, true);
  mode = 'delegate'; await ask(id, 'delegate-now'); mode = 'echo';
  const file = (await cmd(id, 'get_session_stats')).sessionFile;
  const entries = () => readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  const result = entries().find(e => e.message?.toolCallId === 'tc-agent')?.message;
  assert.equal(result?.isError, false, result?.content[0]?.text);
  assert.match(result.content[0].text, /child-ok/);
  const run = (await request(`/api/subagents/${result.details.sessionId}`)).run;
  assert.equal(run.status, 'completed');
  assert.equal(run.parentSessionId, id);
  const detail=async sid=>(await request('/api/sessions/'+sid)).stats;
  for(const sid of [id,result.details.sessionId]){
    const stats=await detail(sid);const raw=readFileSync((await cmd(sid,'get_state')).sessionFile,'utf8').trim().split('\n').map(JSON.parse);
    const usages=raw.map(e=>e.type==='message'?e.message.usage:e.usage).filter(Boolean);
    const n=stats.usageBreakdown.byPurpose.reduce((a,x)=>a+x.usageCount,0);assert.equal(n,usages.length);
    assert.equal(stats.tokens.total,usages.reduce((a,x)=>a+x.input+x.output+x.cacheRead+x.cacheWrite,0));console.log('file-only',sid===id?'parent':'child',n,stats.tokens.total);
  }
  await toggle(false); await cmd(id, 'reload'); await check(id, false);
  console.log('PASS J06 default, enable/reload, Chat only, new, restart, Agent execution and completed child, disable');
  for (const message of ['one','two','three']) await ask(id, message);
  const count = () => entries().filter(e => e.type === 'compaction').length;
  mode = 'gate'; blocked = Promise.withResolvers();
  const compact = cmd(id, 'compact', { customInstructions: 'short' });
  await blocked.promise;
  assert.equal((await cmd(id, 'get_state')).isCompacting, true);
  assert.equal(await cmd(id, 'abort_compaction'), null);
  assert.deepEqual(await compact, { cancelled: true });
  assert.equal(count(), 0);
  mode = 'failure'; await assert.rejects(cmd(id, 'compact'), /internal_error/);
  assert.equal(count(), 0);
  mode = 'echo'; await ask(id, 'again');
  assert.match((await cmd(id, 'compact')).summary, /^done/);
  assert.equal(count(), 1);
  await ask(id, 'after');
  console.log('PASS J09 abort 200/null, compact 200/cancelled, actual failure internal_error, retry, one record and continuation');
  const timeline = join(root, 'timeline');
  writeFileSync(join(root, 'start'), '');
  await until(() => existsSync(timeline) && readFileSync(timeline, 'utf8').includes('pending'));
  await stop();
  const log = readFileSync(timeline, 'utf8');
  console.log(log.trim());
  assert.deepEqual(log.trim().split('\n').map(line => line.split(' ')[1]), [
    'start', 'shared-2', 'pending', 'SIGTERM', 'settle-start', 'settle-start', 'release', 'written', 'settle-end', 'settle-end', 'exit',
  ]);
  assert.ok(JSON.parse(readFileSync(join(agent, 'auth.json'), 'utf8'))['gate-probe']?.key?.length === 64);
  console.log('PASS J12 parent and child shared the same model runtime; one persistent write before both settlements and exit');
} finally {
  provider.close(); provider.closeAllConnections();
  await stop();
  rmSync(root, { recursive: true, force: true });
}
