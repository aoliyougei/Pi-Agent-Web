import assert from 'node:assert/strict';
import test from 'node:test';
import { createJiti } from 'jiti';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const jiti = createJiti(import.meta.url, { tsconfigPaths: true });
const { useAgentSession } = await jiti.import('./useAgentSession.ts');
const { AgentEventConnection } = await jiti.import('../lib/agent-event-connection.ts');

test('a running session reattaches the event stream after a strict-mode mount replay', async t => {
  const effects = [], connections = [];
  t.mock.method(React, 'useEffect', effect => {
    if (/sessionHookMountedRef.current = true|!sessionRunning\) return/.test(String(effect))) effects.push(effect);
  });
  t.mock.method(globalThis, 'fetch', async () => Response.json({ context: { messages: [] } }));
  t.mock.method(AgentEventConnection.prototype, 'maintain', function (id) { connections.push(this.options.shouldMaintain(id)); });
  function Session() {
    useAgentSession({ session: { id: 's1' }, sessionRunning: true });
    return null;
  }
  renderToStaticMarkup(createElement(Session));
  for (let i = 0; i < 2; i++) {
    const cleanup = effects.map(effect => effect());
    for (const fn of cleanup) fn?.();
  }
  await new Promise(setImmediate);
  assert.deepEqual(connections, [true, true]);
});
