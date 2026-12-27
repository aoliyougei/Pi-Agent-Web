import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, get } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { createSlowRelay } from './slow-relay.mjs';

const path = id => `/internal/v1/api/agent/${id}/events?cwd=fixture`;
const frame = id => `id: ${id}\ndata: {}\n\n`;
async function fixture(t, handler) {
  async function start(server) {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => { server.close(); server.closeAllConnections(); });
    return server.address().port;
  }
  const upstream = await start(createServer(handler));
  const port = await start(createSlowRelay(upstream));
  const base = `http://127.0.0.1:${port}`;
  return {
    base,
    async control(action, id = 'A') {
      const res = await fetch(`${base}/control/${id}/${action}`, { method: 'POST' });
      assert.equal(res.status, 200);
      return res.json();
    },
  };
}

async function until(check) {
  for (let i = 0; i < 200; i++) {
    if (await check()) return;
    await delay(10);
  }
  assert.fail('stream did not reach expected state');
}

test('pause A only, preserve cursor and forward each frame once on resume', { timeout: 6000 }, async t => {
  let stream, received;
  const { base, control } = await fixture(t, (req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    if (req.url === path('B')) return res.end(frame(9));
    received = [req.url, req.headers['last-event-id'], req.headers.authorization];
    stream = res;
    res.write(frame(1));
  });
  const response = await fetch(base + path('A'), { headers: { 'last-event-id': '0', authorization: 'fixture' } });
  assert.deepEqual(received, [path('A'), '0', 'fixture']);
  const before = await control('pause');
  assert.equal(before[0].bytes, frame(1).length);
  stream.write(frame(2));
  assert.equal(await (await fetch(base + path('B'))).text(), frame(9));
  assert.deepEqual(await control('state'), before);
  await control('resume');
  stream.end(frame(3));
  assert.equal(await response.text(), frame(1) + frame(2) + frame(3));
  await until(async () => (await control('state')).length === 0);
});

test('a slow downstream blocks upstream reads and disconnect releases the stream', { timeout: 7000 }, async t => {
  let closed = false;
  const { base, control } = await fixture(t, (_, res) => {
    res.on('close', () => { closed = true; });
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const chunk = Buffer.alloc(64 * 1024, 120);
    const pump = () => {
      while (!res.destroyed && res.write(chunk)) { /* stop at the socket high water mark */ }
      if (!res.destroyed) res.once('drain', pump);
    };
    pump();
  });
  const req = get(base + path('A'));
  t.after(() => req.destroy());
  const [client] = await once(req, 'response');
  client.pause();
  await until(async () => {
    const [a] = await control('state');
    if (!a?.blocked) return false;
    await delay(80);
    const [b] = await control('state');
    return b?.blocked && a.bytes === b.bytes;
  });
  await control('pause');
  req.destroy();
  await until(async () => closed && (await control('state')).length === 0);
});

test('do not translate 409 or change a non-event command', async t => {
  const { base } = await fixture(t, async (req, res) => {
    if (req.method === 'POST') {
      let text = '';
      for await (const chunk of req) text += chunk;
      return res.end(text);
    }
    res.writeHead(409, { 'content-type': 'application/json' });
    res.end('{"error":{"code":"session_locked"}}');
  });
  const conflict = await fetch(base + path('A'));
  assert.equal(conflict.status, 409);
  assert.equal((await conflict.json()).error.code, 'session_locked');
  const post = await fetch(base + '/internal/v1/api/agent/A', { method: 'POST', body: 'command' });
  assert.equal(await post.text(), 'command');
});
