import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const jiti = createJiti(import.meta.url, { tsconfigPaths: true });
const { useAgentSession } = await jiti.import("./useAgentSession.ts");

test("a pending session snapshot restores only fields not superseded by live events", async (t) => {
  // The server renderer has no commit phase. Drive the real mount effect and record its state writes.
  let mount, emit, requested, response, session;
  const writes = [];
  const useState = React.useState;
  t.mock.method(React, "useState", (initial) => {
    const [state, set] = useState(initial);
    return [state, (value) => { writes.push(value); set(value); }];
  });
  t.mock.method(React, "useEffect", (effect) => {
    if (String(effect).includes("sessionHookMountedRef.current = true")) mount = effect;
  });
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/state") || url === "/api/agent/s1") {
      requested.resolve();
      return response.promise;
    }
    return Response.json({ context: { messages: [] }, success: true });
  });
  function Session() {
    session = useAgentSession({ session: { id: "s1" } });
    emit = session.handleAgentEventRef.current;
    return null;
  }
  const queued = { steering: ["first"], followUp: ["next"] };
  const empty = { steering: [], followUp: [] };
  const busy = { isCompacting: true, queuedMessages: queued };
  async function restore(state, ...events) {
    requested = Promise.withResolvers();
    response = Promise.withResolvers();
    renderToStaticMarkup(createElement(Session));
    const cleanup = mount();
    try {
      await requested.promise;
      for (const event of events) emit(event);
      await new Promise(setImmediate);
      writes.length = 0;
      response.resolve(Response.json({ running: !!state, state }));
      await new Promise(setImmediate);
      return {
        compact: writes.filter(v => typeof v === "boolean"),
        queue: writes.filter(v => v?.steering),
      };
    } finally {
      cleanup();
    }
  }
  const end = { type: "compaction_end", aborted: true };
  const consumed = { type: "queue_update", ...empty };
  assert.deepEqual({
    current: await restore(busy),
    finished: await restore(busy, end),
    consumed: await restore(busy, consumed),
    both: await restore(busy, end, consumed),
    newer: await restore({ isCompacting: false, queuedMessages: empty },
      { type: "auto_compaction_start" }, { type: "queue_update", ...queued }),
    dormant: await restore(undefined, { type: "queue_update", ...queued }),
  }, {
    current: { compact: [true], queue: [queued] },
    finished: { compact: [], queue: [queued] },
    consumed: { compact: [true], queue: [] },
    both: { compact: [], queue: [] },
    newer: { compact: [], queue: [] },
    dormant: { compact: [], queue: [] },
  });

  const old = { tokensBefore: 100, estimatedTokensAfter: 25 };
  const fresh = { tokensBefore: 200, estimatedTokensAfter: 40 };
  for (const slash of [false, true]) {
    for (const order of ['http', 'sse', 'navigate', 'cancel', 'error']) {
      requested = Promise.withResolvers();
      response = Promise.withResolvers();
      renderToStaticMarkup(createElement(Session));
      assert.equal(session.lastSuccessfulCompact, null);
      const done = slash ? session.handleBuiltinSlashCommand('/compact') : session.handleCompact();
      await requested.promise;
      emit({ type: 'compaction_start', reason: 'manual' });
      writes.length = 0;
      if (order === 'navigate') await session.handleNavigate('another');
      if (order === 'sse') {
        emit({ type: 'compaction_end', reason: 'manual', result: old });
        emit({ type: 'auto_compaction_start' });
        emit({ type: 'auto_compaction_end', result: fresh });
      }
      if (order === 'error') emit({ type: 'compaction_end', errorMessage: 'failed' });
      response.resolve(Response.json({ success: true, data: order === 'cancel' ? { cancelled: true } : old }));
      await done;
      if (order === 'http' || order === 'navigate') emit({ type: 'compaction_end', reason: 'manual', result: old });
      const results = writes.filter(v => v?.tokensBefore !== undefined).map(v => v.tokensBefore);
      assert.deepEqual(results, order === 'sse' ? [100, 100, 200, 200] : order === 'http' ? [100, 100] : [], order);
    }
  }

  // A command can finish over HTTP after its SSE end and the next compaction start.
  for (const slash of [false, true]) {
    requested = Promise.withResolvers();
    response = Promise.withResolvers();
    renderToStaticMarkup(createElement(Session));
    const done = slash ? session.handleBuiltinSlashCommand("/compact") : session.handleCompact();
    await requested.promise;
    emit({ type: "compaction_start" });
    emit(end);
    emit({ type: "auto_compaction_start" });
    writes.length = 0;
    response.resolve(Response.json({ success: true, data: { cancelled: true } }));
    await done;
    assert.ok(!writes.includes(false), "a cancelled command must not clear a new compaction");
  }
});
