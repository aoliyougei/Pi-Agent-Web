import assert from 'node:assert/strict';
import test from 'node:test';
import { createJiti } from 'jiti';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const jiti = createJiti(import.meta.url, { tsconfigPaths: true });
const { useAgentSession } = await jiti.import('./useAgentSession.ts');

function render(id, restoreSubmission) {
  let hook;
  function Session() {
    hook = useAgentSession({
      session: id ? { id } : null, newSessionCwd: '/tmp', newSessionDraftKey: 'new:local',
      chatInputRef: { current: { restoreSubmission, rekeyDraft() {} } },
    });
    return null;
  }
  renderToStaticMarkup(createElement(Session));
  return hook;
}

for (const fresh of [false, true]) {
  test(`queue callbacks cannot overtake ${fresh ? 'new' : 'existing'} session admission`, async (t) => {
    const id = fresh ? 'created' : 'existing';
    const created = Promise.withResolvers(), connected = Promise.withResolvers();
    const posted = Promise.withResolvers(), accepted = Promise.withResolvers();
    const requests = [], restored = [];
    const image = { data: 'AQID', mimeType: 'image/png' };
    const restore = (...args) => restored.push(args);
    const original = globalThis.EventSource;
    globalThis.EventSource = class {
      readyState = 1;
      constructor() { connected.resolve(this); }
      close() {}
    };
    t.after(() => { globalThis.EventSource = original; });
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      if (url === '/api/agent/new') return created.promise;
      if (options?.method !== 'POST') return Response.json({});
      const body = JSON.parse(options.body);
      if (body.type === 'prompt') {
        requests.push([url, body.streamingBehavior ?? 'first']);
        if (!body.streamingBehavior) { posted.resolve(); return accepted.promise; }
      }
      return Response.json({ success: true });
    });
    const a = render(fresh ? null : id, restore);
    const sending = a.handleSend('first', [image]);
    if (fresh) {
      await a.handleSteer('before id');
      created.resolve(Response.json({ sessionId: id }));
    }
    const source = await connected.promise;
    await a.handleSteer('early', [image]);
    const beforeSSE = [...requests];
    source.onmessage({ data: JSON.stringify({ type: 'connected' }) });
    await posted.promise;
    a.handleAgentEventRef.current({ type: 'agent_start' });
    await a.handleFollowUp('second');
    await a.handlePromptWithStreamingBehavior('/command', 'steer');
    await render(id, restore).handleSteer('remount');
    await render('remote', restore).handleFollowUp('independent');
    const beforeAck = [...requests];
    accepted.resolve(Response.json({ success: true }));
    await sending;
    await a.handleSteer('confirmed', [image]);
    assert.deepEqual(beforeSSE, []);
    assert.deepEqual(beforeAck, [[`/api/agent/${id}`, 'first'], ['/api/agent/remote', 'followUp']]);
    assert.deepEqual(requests.slice(beforeAck.length), [[`/api/agent/${id}`, 'steer']]);
    assert.deepEqual(restored.find(([text]) => text === 'early'), ['early', [image], fresh ? 'new:local' : id]);
  });
}

for (const mode of ['connect failed', 'rejected', 'lost response']) {
  test(`admission releases without retry after ${mode}`, async (t) => {
    const id = 'retry';
    const sent = [], restored = [];
    const original = globalThis.EventSource;
    t.mock.method(console, 'error', () => {});
    globalThis.EventSource = class {
      readyState = 1;
      constructor() {
        if (mode === 'connect failed') throw new Error('unavailable');
        queueMicrotask(() => this.onmessage({ data: JSON.stringify({ type: 'connected' }) }));
      }
      close() {}
    };
    t.after(() => { globalThis.EventSource = original; });
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      if (options?.method !== 'POST') return Response.json({ running: false, context: { messages: [] } });
      const body = JSON.parse(options.body);
      sent.push(body.message);
      if (body.streamingBehavior) return Response.json({ success: true });
      if (mode === 'lost response') throw new Error('network');
      return Response.json({ code: 'prompt_rejected', accepted: false, error: 'rejected' }, { status: 500 });
    });
    const a = render(id, (text) => restored.push(text));
    await a.handleSend('first');
    assert.deepEqual(restored, mode === 'lost response' ? [] : ['first']);
    a.handleAgentEventRef.current({ type: 'agent_start' });
    await a.handleFollowUp('manual');
    assert.deepEqual(sent, mode === 'connect failed' ? ['manual'] : ['first', 'manual']);
  });
}
