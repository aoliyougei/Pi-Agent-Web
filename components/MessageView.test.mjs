import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, {
  jsx: { runtime: "automatic" },
  tsconfigPaths: true,
});
const React = await jiti.import("react");
const { renderToStaticMarkup } = await jiti.import("react-dom/server");
const {
  MessageView,
  getTokenEstimateText,
  getToolCallInputText,
  replaceUserMessageText,
} = await jiti.import("./MessageView.tsx");
const { I18nProvider } = await jiti.import("@/hooks/useI18n");

function renderMessage(message, props = {}) {
  return renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(MessageView, { message, ...props }),
    ),
  );
}

test("usage honors server total independently of estimated parts and provider-total metadata", () => {
  for (const totalFromProvider of [undefined, false, true]) {
    for (const total of [0, 0.1234]) {
      const html = renderMessage({
        role: "assistant", provider: "test", model: "fixture", content: [{ type: "text", text: "done" }],
        usage: { input: 100, output: 10, cacheRead: 0, cacheWrite: 0,
          cost: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total,
            ...(totalFromProvider === undefined ? {} : { totalFromProvider }),
          },
        },
      });
      assert.ok(html.includes(`$${total.toFixed(4)}`));
      assert.match(html, totalFromProvider ? /Provider-reported cost/ : /Estimated cost/);
      assert.doesNotMatch(html, /\$10\.0000/);
    }
  }
});

test("completed usage expands by message, never estimating a missing or zero total from parts", () => {
  const usage = { input: 120, output: 100, cacheRead: 1170, cacheWrite: 10,
    cost: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 0, totalFromProvider: true } };
  const msg = { role: 'assistant', provider: 'sample', model: 'echo', content: [{ type: 'text', text: 'done' }], usage };
  const html = renderMessage(msg);
  assert.match(html, /<details[^>]*>[\s\S]*sample\/echo[\s\S]*1,400[\s\S]*90\.0%/);
  assert.match(html, /Provider-reported cost: \$0\.0000/);
  assert.match(html, /\$4\.0000/);
  assert.doesNotMatch(html, /\$10\.0000/);
  for (const input of [0, undefined, NaN]) {
    const missing = renderMessage({ ...msg, usage: { input, cacheRead: 0, cacheWrite: 0, output: 1 } });
    assert.match(missing, /—/);
    assert.doesNotMatch(missing, /NaN|Infinity|\$0\.0000/);
  }
  assert.doesNotMatch(renderMessage(msg, { isStreaming: true }), /<details/);
  assert.doesNotMatch(renderMessage({ ...msg, usage: undefined }), /<details/);
});

test('compaction shows only its own valid prior count', () => {
  const summary = tokensBefore => renderMessage({ role: 'custom', customType: 'compaction', display: true,
    content: 'summary', details: { tokensBefore } });
  assert.match(summary(1234), /Before: 1,234/);
  for (const n of [undefined, -1, Infinity]) assert.doesNotMatch(summary(n), /Before:/);
});

test('tool headers distinguish arguments, activity by id, and paired results', () => {
  const tool = { type: 'toolCall', toolCallId: 'a', toolName: 'read', input: {} };
  function header(fields, ids, error) {
    return renderMessage({ role: 'assistant', content: [{ ...tool, ...fields }] }, {
      activeToolIds: new Set(ids), toolResults: error === undefined ? undefined : new Map([['a', { content: [], isError: error }]]),
    });
  }
  assert.match(header({}, ['b']), /No result yet/);
  assert.match(header({ rawInput: '' }, []), /Generating parameters/);
  assert.match(header({ rawInput: '' }, ['a']), /Running/);
  assert.match(header({}, ['a'], false), /Succeeded/);
  assert.match(header({}, ['a'], true), /Failed/);
  assert.match(header({ argumentsError: 'bad' }, ['a'], false), /Invalid arguments/);
});

test("malformed tool calls render their argument error safely", () => {
  const html = renderMessage({ role: 'assistant', provider: 'test', model: 'fixture', content: [
    { type: 'toolCall', toolCallId: 'bad', toolName: 'read', input: {}, argumentsError: 'Invalid JSON: <script>bad</script>' },
  ] });
  assert.match(html, /Invalid JSON:/);
  assert.doesNotMatch(html, /<script>bad<\/script>/);
});

test("keeps streamed tool input out of collapsed markup while counting it", () => {
  const block = {
    type: "toolCall",
    toolCallId: "call-write-1",
    toolName: "write",
    input: {},
    rawInput: '{"path":"/tmp/file","content":"secret-stream-fragment',
  };
  const html = renderMessage({
    role: "assistant",
    provider: "anthropic",
    model: "claude-test",
    content: [block],
  }, { isStreaming: true });

  assert.match(html, /write/);
  assert.match(html, /Generating parameters/);
  assert.doesNotMatch(html, /secret-stream-fragment/);
  assert.equal(getToolCallInputText(block), block.rawInput);
  assert.equal(getTokenEstimateText(block), block.rawInput);
});

test("renders subagents as standard tool calls with only an extra session button", () => {
  const block = {
    type: "toolCall",
    toolCallId: "call-agent-1",
    toolName: "Agent",
    input: {
      subagent_type: "Explore",
      prompt: "Find the parser",
      description: "Find parser",
    },
  };
  const result = {
    role: "toolResult",
    toolCallId: block.toolCallId,
    content: [{ type: "text", text: "Parser is in lib/parser.ts" }],
    details: {
      kind: "pi-web-subagent",
      sessionId: "child-session",
      profile: "Explore",
      description: "Find parser",
      status: "completed",
      runInBackground: false,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  };
  const html = renderMessage({
    role: "assistant",
    provider: "anthropic",
    model: "claude-test",
    content: [block],
  }, {
    toolResults: new Map([[block.toolCallId, result]]),
    onOpenSession() {},
  });

  assert.match(html, /border:1px solid rgba\(34,197,94,0\.25\)/);
  assert.match(html, />Agent</);
  assert.match(html, />Explore</);
  assert.match(html, /aria-label="Open sub-agent session"/);
  assert.doesNotMatch(html, />completed</);
  assert.doesNotMatch(html, />Find parser</);

  const ordinaryHtml = renderMessage({
    role: "assistant",
    provider: "anthropic",
    model: "claude-test",
    content: [{ ...block, toolCallId: "call-extension-1", toolName: "extension_tool" }],
  }, {
    toolResults: new Map(),
    onOpenSession() {},
  });
  assert.doesNotMatch(ordinaryHtml, /Open sub-agent session/);
});

const COMPLETE_SKILL_EXPANSION = `<skill name="review" location="/skills/review/SKILL.md">
References are relative to /skills/review.

Review the supplied files.
</skill>

src/main.ts`;

test("renders a provider error when the assistant message has no content", () => {
  const html = renderMessage({
    role: "assistant",
    provider: "openai",
    model: "gpt-test",
    content: [],
    stopReason: "error",
    errorMessage: "OpenAI API error (403): <html>request forbidden</html>",
  });

  assert.match(html, /role="alert"/);
  assert.match(html, /Error: OpenAI API error \(403\)/);
  assert.match(html, /&lt;html&gt;request forbidden&lt;\/html&gt;/);
});

test("renders partial assistant content before the provider error", () => {
  const html = renderMessage({
    role: "assistant",
    provider: "openai",
    model: "gpt-test",
    content: [{ type: "text", text: "Partial response" }],
    stopReason: "error",
    errorMessage: "Connection closed",
  });

  assert.match(html, /Partial response/);
  assert.match(html, /Error: Connection closed/);
});

test("renders a complete SDK skill expansion as a compact command", () => {
  const html = renderMessage({
    role: "user",
    content: COMPLETE_SKILL_EXPANSION,
  });

  assert.match(html, /\/skill:review/);
  assert.match(html, /src\/main\.ts/);
  assert.match(html, /aria-expanded="false"/);
  assert.doesNotMatch(html, /Review the supplied files/);
});

test("does not collapse incomplete skill-looking user text", () => {
  const html = renderMessage({
    role: "user",
    content: '<skill name="review" location="/skills/review/SKILL.md">\nordinary user text',
  });

  assert.match(html, /ordinary user text/);
  assert.doesNotMatch(html, /aria-expanded/);
});

test("keeps attached images when restoring a compact command for editing", () => {
  const image = {
    type: "image",
    source: { type: "base64", media_type: "image/png", data: "QUJDRA==" },
  };
  const restored = replaceUserMessageText({
    role: "user",
    content: [{ type: "text", text: COMPLETE_SKILL_EXPANSION }, image],
  }, "/skill:review src/main.ts");

  assert.deepEqual(restored.content, [
    { type: "text", text: "/skill:review src/main.ts" },
    image,
  ]);
});

test("renders user-message images as buttons that open a larger preview", () => {
  const html = renderMessage({
    role: "user",
    content: [
      { type: "text", text: "inspect this" },
      { type: "image", data: "YWJj", mimeType: "image/png" },
    ],
    timestamp: Date.now(),
  });

  assert.match(html, /<button[^>]+aria-label="Preview image"[^>]*>/);
  assert.match(html, /<img[^>]+src="data:image\/png;base64,YWJj"/);
});

test("renders custom-message images as buttons that open a larger preview", () => {
  const html = renderMessage({
    role: "custom",
    customType: "extension",
    content: [{ type: "image", data: "YWJj", mimeType: "image/png" }],
    timestamp: Date.now(),
  });

  assert.match(html, /<button[^>]+aria-label="Preview image"[^>]*>/);
  assert.match(html, /<img[^>]+src="data:image\/png;base64,YWJj"/);
});
