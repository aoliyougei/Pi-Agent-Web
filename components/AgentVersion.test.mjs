import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createJiti } from "jiti";

test("Pi and RPC have separate visible labels even while the backend is unavailable", async () => {
  const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, tsconfigPaths: true });
  const { createElement } = await jiti.import("react");
  const { renderToStaticMarkup } = await jiti.import("react-dom/server");
  const { I18nProvider } = await jiti.import("@/hooks/useI18n");
  const { AgentVersion } = await jiti.import("./AgentVersion.tsx");
  const html = renderToStaticMarkup(createElement(I18nProvider, null, createElement(AgentVersion)));
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  assert.equal(text, "Pi Unknown pi-agent-rpc Unknown");
});

test("chat displays connected RPC version instead of a build-time Pi version", async () => {
  const chat = await readFile(new URL("./ChatWindow.tsx", import.meta.url), "utf8");
  assert.match(chat, /<AgentVersion\s*\/>[\s\S]*pi-agent-web/);
  assert.doesNotMatch(chat, /NewSessionUpdateLink|\/api\/app-update/);
  assert.match(chat, /NEXT_PUBLIC_PROJECT_VERSION/);
  assert.doesNotMatch(chat, /NEXT_PUBLIC_PI_VERSION/);
  const source = await readFile(new URL("./AgentVersion.tsx", import.meta.url), "utf8");
  assert.match(source, /\/api\/agent\/version/);
  assert.match(source, /version\.piVersion[\s\S]*pi-agent-rpc[\s\S]*version\.serverVersion/);
  assert.match(source, /AbortController/);
});
