// Docker-only Web regression. Intercept browser HTTP; no RPC or provider traffic.
import assert from 'node:assert/strict';
import { chromium } from '/tmp/web-browser/node_modules/playwright/index.mjs';

const base = process.env.WEB_TEST_URL ?? 'http://127.0.0.1:30141';
const cwd = '/tmp/fixture';
const session = { id: 'web111', cwd, projectRoot: cwd, projectKey: cwd, path: `${cwd}/a.jsonl`, messageCount: 1,
  firstMessage: 'Fixture session', created: '2026-12-26', modified: '2026-12-26' };
const original = { providers: { sample: {
  baseUrl: 'http://localhost/v1', headers: { 'X-Custom': 'value' },
  models: [{ id: 'echo', api: 'openai-completions', name: 'Echo', compat: { supportsDeveloperRole: true } },
    { id: 'pixels', type: 'image', api: 'pi-image', cost: { input: 1, output: 2 } },
    { id: 'classify', type: 'classifier', api: 'pi-decision', cost: { input: 2, output: 3 } }],
  modelOverrides: { echo: { name: 'chat' } }, imageModelOverrides: { pixels: { name: 'image' } },
  classifierModelOverrides: { classify: { name: 'classifier' } },
} } };
let config = structuredClone(original);
let loadFailure = false, piVersion = '1.11.0', costSource = 'provider';
const puts = [], commands = [], errors = [], agentPuts = [];
let agentsEnabled = true, rejectAgentSave = true;
let compactOutcome = 'cancel', detailRequests = 0;
const model = { provider: 'sample', modelId: 'echo' };
const stats = { userMessages: 0, assistantMessages: 1, toolCalls: 0, toolResults: 0, totalMessages: 1,
  tokens: { input: 10, output: 1, cacheRead: 0, cacheWrite: 0, total: 11 }, cost: 0 };
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(8000);
page.on('pageerror', e => errors.push(e.message));
await page.route('**/api/**', route => {
  const req = route.request(), path = new URL(req.url()).pathname;
  const json = (body, status = 200) => route.fulfill({ status, json: body });
  switch (path) {
    case '/api/agent/version': return json({ protocolVersion: 1, serverVersion: '0.4.1', piVersion, capabilities: ['project-session-discovery'] });
    case '/api/agent-backends': return json({ backends: [{ id: 'default', name: 'Fixture', hasToken: true }] });
    case '/api/cwd/validate': return json({ cwd, projectKey: cwd, projectRoot: cwd });
    case '/api/home': return json({ home: '/home/node' });
    case '/api/subagents/profiles': return json({ profiles: [] });
    case '/api/subagents/settings':
      if (req.method() === 'PUT') {
        agentPuts.push(req.postDataJSON());
        if (rejectAgentSave) return json({ error: 'fixture rejected settings' }, 500);
        agentsEnabled = req.postDataJSON().enabled;
      }
      return json({ enabled: agentsEnabled });
    case '/api/file-index': return json({ files: ['@types/a.ts', 'src/index.ts'], truncated: false });
    case '/api/models-config':
      if (req.method() === 'PUT') { config = req.postDataJSON(); puts.push(config); return json({ success: true }); }
      return loadFailure ? json({ error: 'unavailable' }, 503) : json(config);
    case '/api/models': return json({ models: { echo: 'Echo' }, defaultModel: model,
      modelList: [{ id: 'echo', name: 'Echo', provider: 'sample' }, { id: 'echo', name: 'Other Echo', provider: 'other' }],
      thinkingLevels: { 'sample:echo': ['off', 'high'], 'other:echo': ['medium'] } });
    case '/api/sessions': return json({ sessions: [session], runningSessionIds: [] });
    case '/api/agent/running': return json({ runningSessionIds: [] });
    case '/api/sessions/web111':
      detailRequests++;
      return json({ sessionId: session.id, filePath: session.path, cwd, leafId: 'a',
      context: { model, thinkingLevel: 'off', messages: [{ role: 'assistant', provider: 'sample', model: 'echo',
        content: [{ type: 'text', text: 'Ready fixture' }], timestamp: Date.now() }], entryIds: ['a'], hasMore: false },
      stats: { ...stats, costSource } });
    case '/api/sessions/web111/state': return json({ running: false, state: { thinkingLevel: 'off', isStreaming: false, isCompacting: false } });
    case '/api/agent/web111': {
      if (req.method() !== 'POST') return json({ running: false });
      const cmd = req.postDataJSON(); commands.push(cmd);
      if (cmd.type === 'compact') {
        if (compactOutcome === 'error') return json({ error: 'fixture compaction failed' }, 500);
        return json({ success: true, data: compactOutcome === 'cancel'
          ? { cancelled: true } : { tokensBefore: 800, estimatedTokensAfter: 300 } });
      }
      if (cmd.type === 'set_thinking_level' && commands.filter(c => c.type === cmd.type).length > 1) return json({ success: true, data: null });
      if (cmd.type === 'set_thinking_level' || cmd.type === 'set_model') return json({ error: 'fixture rejected change' }, 400);
      return json({ success: true, data: cmd.type === 'get_tools' ? [] : { ...stats, costSource, sessionId: session.id } });
    }
    default: return json({});
  }
});
const button = name => page.getByRole('button', { name, exact: true });
const open = async () => {
  await page.goto(`${base}/?session=web111`, { timeout: 60000 });
  await page.getByText('Ready fixture', { exact: true }).first().waitFor({ timeout: 45000 });
};
async function settings() {
  await button('Settings').click();
  if (!await page.getByPlaceholder('provider-name').isVisible()) await button('Models').first().click();
}
async function save() {
  const sent = page.waitForResponse(r => r.url().endsWith('/api/models-config') && r.request().method() === 'PUT');
  await button('Save').click(); await sent;
  await button('Saved').waitFor();
}
try {
  await open(); await settings();
  await page.getByPlaceholder('https://api.example.com/v1').fill('http://localhost/custom');
  await page.getByText('echo', { exact: true }).last().click();
  await page.getByPlaceholder('Display name').fill('Edited');
  await save();
  const expected = structuredClone(original);
  expected.providers.sample.baseUrl = 'http://localhost/custom';
  expected.providers.sample.models[0].name = 'Edited';
  assert.deepEqual(puts[0], expected);
  await open(); await settings();
  await page.getByText('echo', { exact: true }).last().click();
  assert.equal(await page.getByPlaceholder('Display name').inputValue(), 'Edited');
  await button('Remove').click(); await save();
  expected.providers.sample.models.shift();
  assert.deepEqual(puts[1], expected);
  console.log('PASS full PUT, re-read, non-chat costs and overrides, explicit removal');
  loadFailure = true;
  await open();
  const failed = page.waitForResponse(r => r.url().endsWith('/api/models-config') && r.status() === 503);
  await settings(); await failed;
  await page.getByRole('alert').filter({ hasText: 'Could not load model settings' }).waitFor();
  assert.equal(await button('Save').isDisabled(), true, 'failed GET must disable full PUT');
  console.log('PASS failed config load cannot overwrite stored configuration');
  for (const [version, expectedText] of [['1.4.0', 'manual @keep @@types/a.ts '], ['1.11.0', 'manual @keep @types/a.ts ']]) {
    piVersion = version; costSource = version === '1.4.0' ? undefined : 'provider';
    await open();
    const input = page.locator('textarea:visible').last();
    await input.fill('manual @keep @a.ts');
    await page.getByText('@types/a.ts', { exact: true }).first().waitFor();
    await input.press('Tab');
    assert.equal(await input.inputValue(), expectedText);
    await input.fill('');
    if (!costSource) assert.equal(await page.locator('button[title*="Provider-reported cost"]').count(), 0);
  }
  console.log('PASS file completion, literal @, manual prefix and legacy mode');
  await page.locator('button[title*="Provider-reported cost: $0.0000"]:visible').first().waitFor();
  const thinking = button('Change reasoning level');
  assert.equal(await thinking.innerText(), 'off');
  await thinking.click();
  assert.equal(await page.getByText('minimal', { exact: true }).count(), 0);
  const rejected = page.waitForResponse(r => r.url().endsWith('/api/agent/web111') && r.status() === 400);
  await page.getByText('high', { exact: true }).last().click(); await rejected;
  await thinking.filter({ hasText: 'off' }).waitFor();
  await thinking.click();
  const accepted = page.waitForResponse(r => r.url().endsWith('/api/agent/web111') && r.request().postDataJSON()?.type === 'set_thinking_level' && r.ok());
  await page.getByText('high', { exact: true }).last().click(); await accepted;
  await thinking.filter({ hasText: 'off' }).waitFor(); // server clamped the requested level
  const composer = page.locator('textarea:visible').last();
  await composer.fill('/session');
  await composer.press('Enter');
  await page.getByText('Provider-reported cost', { exact: true }).first().waitFor();
  await page.locator('button[title*="Provider-reported cost: $0.0000"]:visible').first().click();
  assert.ok(commands.some(c => c.type === 'get_session_stats'));
  costSource = 'mixed';
  await page.locator('button[title="Change model"]:visible').first().click();
  await page.getByText('Other Echo', { exact: true }).last().click();
  await page.locator('button[title*="Total cost (includes estimates): $0.0000"]:visible').first().waitFor();
  assert.equal(commands.find(c => c.type === 'set_model')?.provider, 'other');
  assert.equal(await thinking.innerText(), 'off');
  assert.equal(commands.some(c => c.type === 'set_tools'), false);
  assert.deepEqual(errors, []);
  console.log('PASS same-cost source refresh, provider selection, restricted thinking, failed switches and passive tools');

  const compactButton = button('Compact context');
  const regressions = [];
  for (const outcome of ['cancel', 'success', 'error']) {
    compactOutcome = outcome;
    for (const text of ['', '/compact', '/compact keep details']) {
      await open();
      await compactButton.waitFor();
      const before = detailRequests;
      const compactResponse = page.waitForResponse(r => r.url().endsWith('/api/agent/web111') &&
        r.request().method() === 'POST' && r.request().postDataJSON().type === 'compact');
      if (!text) await compactButton.click();
      else { await composer.fill(text); await composer.press('Enter'); }
      const response = await compactResponse;
      assert.equal(response.request().postDataJSON().customInstructions, text.includes('keep') ? 'keep details' : undefined);
      await response.finished();
      if (text && outcome !== 'error') await page.waitForFunction(() => document.querySelector('textarea')?.value === '');
      await compactButton.waitFor();
      if (outcome === 'cancel') {
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        if (detailRequests !== before) regressions.push(`${text || 'button'} reloaded session`);
        if (/Compacted context|Command completed|After \(estimated\)|Last successful compaction|Internal error|fixture compaction failed/.test(await page.locator('body').innerText())) {
          regressions.push(`${text || 'button'} displayed a result`);
        }
      } else if (outcome === 'success') {
        await page.getByText(/Manual · Before: 800 → After \(estimated\): 300 tokens \(-62\.5%\)/).first().waitFor();
        if (text) await page.getByText('Compacted context', { exact: true }).first().waitFor();
      } else {
        await page.getByText('fixture compaction failed', { exact: true }).first().waitFor();
      }
    }
    assert.deepEqual(regressions, []);
    assert.equal(commands.filter(c => c.type === 'prompt').length, 0);
    console.log('PASS compact button, slash and custom instructions:', outcome);
  }
  await open();
  await button('Settings').click();
  const toggle = page.getByRole('switch', { name: 'Enable Pi Web built-in sub-agents' });
  const reload = button('Reload session');
  const reloads = () => commands.filter(c => c.type === 'reload').length;
  await button('Sub-agents').click();
  await page.getByRole('switch', { name: 'Enable Pi Web built-in sub-agents', checked: true }).waitFor();
  assert.deepEqual(agentPuts, []);
  await toggle.click();
  await page.getByRole('alert').filter({ hasText: 'fixture rejected settings' }).waitFor();
  assert.equal(await toggle.isChecked(), true);
  assert.equal(await reload.count(), 0);
  rejectAgentSave = false;
  await toggle.click();
  await reload.waitFor();
  assert.equal(await toggle.isChecked(), false);
  assert.equal(reloads(), 0);
  const reloaded = page.waitForResponse(r => r.url().endsWith('/api/agent/web111') &&
    r.request().method() === 'POST' && r.request().postDataJSON().type === 'reload');
  await reload.click();
  assert.equal((await reloaded).status(), 200);
  await page.locator('.agents-feature-reload-notice').waitFor({ state: 'hidden' });
  assert.equal(reloads(), 1);
  await page.keyboard.press('Escape');
  await button('Settings').click();
  await toggle.waitFor();
  assert.equal(await button('Sub-agents').getAttribute('aria-current'), 'page');
  await page.keyboard.press('Escape');
  console.log('PASS sub-agents desktop: historical true, failed PUT, disable, explicit reload and reopen');

  await button('New').click();
  await page.waitForURL(url => !url.searchParams.has('session'));
  await button('Settings').click();
  await button('General').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('combobox', { name: 'Settings' }).selectOption('agents');
  await toggle.click();
  await page.getByRole('switch', { name: 'Enable Pi Web built-in sub-agents', checked: true }).waitFor();
  assert.deepEqual(agentPuts, [{ enabled: false }, { enabled: false }, { enabled: true }]);
  assert.equal(await reload.count(), 0);
  assert.equal(reloads(), 1);
  console.log('PASS sub-agents mobile picker: enable without a session, no reload');
  assert.deepEqual(errors, []);
} catch (error) {
  console.error(errors, (await page.locator('body').innerText()).slice(-1100));
  throw error;
} finally { await browser.close(); }
