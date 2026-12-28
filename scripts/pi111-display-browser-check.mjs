// Isolated Chromium with browser-side HTTP fixtures only.
import assert from 'node:assert/strict';
import { chromium } from '/tmp/web-browser/node_modules/playwright/index.mjs';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const cwd = '/tmp/fixture', model = { provider: 'sample', modelId: 'echo' };
const session = { id: 'web111', cwd, projectRoot: cwd, projectKey: cwd, path: `${cwd}/a.jsonl`, messageCount: 1,
  firstMessage: 'Fixture session', created: '2026-12-26', modified: '2026-12-26' };
const modelList = ['Echo', 'Other Echo', 'Claude Opus 5.6', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
  .map((name, i) => ({ name, id: i < 2 ? 'echo' : String(i), provider: i === 1 ? 'other' : 'sample' }));
const usage = { input: 120, output: 100, cacheRead: 1170, cacheWrite: 10, cost: { total: 0, totalFromProvider: true } };
const assistant = { role: 'assistant', provider: 'sample', model: 'echo', usage, timestamp: Date.now(), content: [{ type: 'text', text: 'Ready fixture' }] };
async function check(locale, width, theme) {
  const page = await browser.newPage({ viewport: { width, height: 875 }, hasTouch: width < 600, colorScheme: theme });
  page.setDefaultTimeout(7000);
  const errors = [], requests = [];
  let runningSessionIds = [];
  const history = { role: 'custom', customType: 'compaction', content: '[Jump back](src/a.ts#L42)', display: true, details: { tokensBefore: 1234 } };
  const links = { ...assistant, content: [{ type: 'text', text: 'Ready fixture\n\n[Jump](src/a.ts:128:3) [Other file](./b.ts) [Read guide](./guide.md#L81)' }] };
  const messages = width === 320 ? [assistant] : [history, links];
  page.on('pageerror', e => errors.push(e.name));
  await page.addInitScript(lang => {
    localStorage.setItem('pi-locale', lang);
    if (!location.search.includes('parallel=1')) return;
    // Keep the fixture stream open across both tool completions.
    window.EventSource = class {
      readyState = 1;
      constructor(url) {
        if (url.includes('/agent/web111/events')) window.stream = this;
      }
      close() { if (window.stream === this) window.stream = null; }
    };
  }, locale);
  await page.route('**/api/**', route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    const json = body => route.fulfill({ json: body });
    requests.push(`${req.method()} ${path}`);
    switch (path) {
      case '/api/agent/version': return json({ serverVersion: '0.5.0', piVersion: '1.11.0', capabilities: ['project-session-discovery'] });
      case '/api/agent-backends': return json({ backends: [{ id: 'default', name: 'Fixture', hasToken: true }] });
      case '/api/cwd/validate': return json({ cwd, projectKey: cwd, projectRoot: cwd });
      case '/api/home': return json({ home: '/home/node' });
      case '/api/models-config': return json({ providers: { sample: { baseUrl: 'http://localhost/v1', models: [
        { id: 'chatmodel', input: ['image'] }, { id: 'decision', type: 'classifier' }, { id: 'pixels', type: 'image' }, { id: 'odd', type: 'unknown' },
      ] } } });
      case '/api/models': return json({ models: { echo: 'Echo' }, defaultModel: model, modelList,
        thinkingLevels: { 'sample:echo': ['off'], 'other:echo': ['auto', 'low', 'high'] } });
      case '/api/sessions': return json({ sessions: [session], runningSessionIds });
      case '/api/agent/running': return json({ runningSessionIds });
      case '/api/subagents/profiles': return json({ profiles: [] });
      case '/api/subagents/settings': return json({ builtInEnabled: true });
      case '/api/sessions/web111': return json({ sessionId: session.id, filePath: session.path, cwd, leafId: 'a',
        context: { model, thinkingLevel: 'off', messages, entryIds: messages.map((_, i) => String(i)), hasMore: width === 320 } });
      case '/api/sessions/web111/state':
      case '/api/agent/web111': return json(req.method() === 'POST' ? { success: true, data: [] }
        : { running: !!runningSessionIds.length, state: { isStreaming: !!runningSessionIds.length, isCompacting: false } });
      default: return path.startsWith('/api/files/') ? json({ language: path.endsWith('.md') ? 'markdown' : 'typescript', content: 'a\n'.repeat(260) }) : json({});
    }
  });
  const restored = page.waitForResponse(r => new URL(r.url()).pathname === '/api/sessions/web111/state', { timeout: 45000 });
  await page.goto(`${process.env.WEB_TEST_URL ?? 'http://127.0.0.1:30141'}/?session=web111`, { timeout: 60000 });
  await (await restored).finished();
  await page.getByText('Ready fixture', { exact: true }).first().waitFor({ timeout: 45000 });
  const selector = page.locator('.model-selector.is-toolbar > button:visible').first();
  const option = name => page.getByRole('option').filter({ hasText: name });
  await page.waitForLoadState('networkidle');
  const count = requests.length;
  await selector.click();
  assert.match(await option('Other Echo').innerText(), /low.*high/);
  assert.doesNotMatch(await option('Other Echo').innerText(), /auto|off/);
  assert.match(await page.getByRole('option', { selected: true }).innerText(), /off/);
  assert.equal((await option('Opus').innerText()).trim(), 'Claude Opus 5.6');
  await page.locator('.model-selector input:visible').fill('opus56');
  assert.equal(await page.getByRole('option').count(), 1);
  await page.keyboard.press('Escape');
  const summary = page.locator('summary').filter({ hasText: '$0.0000' });
  if (width < 600) await summary.tap(); else await summary.press('Enter');
  await page.getByText('90.0%', { exact: false }).first().waitFor();
  assert.deepEqual(requests.slice(count).filter(path => path !== 'GET /api/agent/running'), []);
  assert.equal(await page.locator('[data-compacted-history]').count(), width === 320 ? 0 : 1);
  assert.ok(!requests.some(url => url.includes('/export')));
  if (width === 1440) {
    {
      for (const [label, line] of [['Jump', 128], ['Jump back', 42], ['Jump', 128]]) {
        await page.getByRole('link', { name: label, exact: true }).click();
        await page.waitForFunction(n => {
          const target = document.querySelector(`.file-source-line[data-line-number="${n}"]`);
          const parent = target?.closest('.file-viewer-content')?.getBoundingClientRect();
          return parent && Math.abs(target.getBoundingClientRect().top - parent.top - parent.height / 2) < 40;
        }, line);
      }
      assert.ok(!requests.some(url => url.includes('128')));
      const panel = page.locator('.file-viewer-content');
      await panel.evaluate(node => { node.scrollTop = 10; });
      await page.getByRole('link', { name: 'Other file' }).click();
      await page.locator('.file-viewer-path[title="/tmp/fixture/b.ts"]').waitFor();
      await page.locator('span[title="/tmp/fixture/src/a.ts"]').click();
      await page.waitForFunction(() => document.querySelector('.file-viewer-content')?.scrollTop === 10);
      const guide = page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.pathname.endsWith('/guide.md') && url.searchParams.get('type') === 'read';
      });
      await page.getByRole('link', { name: 'Read guide' }).click();
      await (await guide).finished();
      await page.locator('.file-viewer-path[title="/tmp/fixture/guide.md"]').waitFor();
      await page.locator('.file-source-line[data-line-number="81"]').waitFor();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.ok(await page.evaluate(() => document.querySelector('.file-viewer-content')?.scrollTop > 500
        && !!document.querySelector('.file-source-line[data-line-number="81"]')), 'Markdown line must stay in source view');
    }
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    if (!await page.getByPlaceholder('provider-name').isVisible()) await page.getByRole('button', { name: 'Models', exact: true }).first().click();
    await page.getByText('chatmodel', { exact: true }).first().waitFor();
    const rows = await page.locator('.models-sidebar-indented-item:not(.models-sidebar-add-item)').allInnerTexts();
    assert.deepEqual(rows.map(text => text.replace(/\s/g, '')), ['chatmodelChat', 'decisionClassifier', 'pixelsImage', 'oddUnknown']);
    await page.getByRole('button', { name: 'Sub-agents', exact: true }).click();
    await page.getByText('New sub-agent', { exact: true }).first().click();
    await page.locator('.model-selector.is-field > button').first().click();
    await page.locator('.model-selector.is-field input').fill('opus56');
    await option('Opus').first().waitFor();
    assert.ok(!requests.some(url => url.startsWith('PUT')));
    runningSessionIds = ['web111'];
    await page.goto(`${process.env.WEB_TEST_URL ?? 'http://127.0.0.1:30141'}/?session=web111&parallel=1`);
    await page.getByText('Ready fixture', { exact: true }).first().waitFor();
    await page.waitForFunction(() => !!window.stream);
    const emit = event => page.evaluate(data => window.stream.onmessage({ data: JSON.stringify(data) }), event);
    await emit({ type: 'connected', isStreaming: true });
    await emit({ type: 'agent_start' });
    const tools = ['firstTool', 'secondTool'].map(name => ({ type: 'toolCall', id: name, name, arguments: {} }));
    await emit({ type: 'message_end', message: { ...assistant, usage: undefined, content: tools } });
    for (const tool of tools) await emit({ type: 'tool_execution_start', toolCallId: tool.id, toolName: tool.name });
    const row = name => page.locator('button').filter({ hasText: name });
    await row('firstTool').filter({ hasText: 'Running' }).waitFor();
    for (const tool of tools.reverse()) {
      await emit({ type: 'tool_execution_end', toolCallId: tool.id });
      const result = { role: 'toolResult', toolCallId: tool.id, toolName: tool.name, content: [], isError: false };
      await emit({ type: 'message_start', message: result });
      await emit({ type: 'message_end', message: result });
      await row(tool.name).filter({ hasText: 'Succeeded' }).waitFor();
      if (tool.name === 'secondTool') await row('firstTool').filter({ hasText: 'Running' }).waitFor();
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS', locale, width, theme);
  await page.close();
}
try {
  await check('en', 1440, 'dark');
  await check('zh-CN', 390, 'light');
  await check('zh-TW', 320, 'dark');
} finally { await browser.close(); }
