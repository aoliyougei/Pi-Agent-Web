// Run against the Docker dev server with local HTTP fixtures only.
import assert from 'node:assert/strict';
import { chromium } from '/tmp/web-browser/node_modules/playwright/index.mjs';

const base = 'http://127.0.0.1:30141';
const cwd = '/app/Pi-Agent-Web';
const sessions = ['Dashboard demo', 'After compaction'].map((name, i) => ({
  id: `demo-${i}`, name, cwd, projectRoot: '/app', projectKey: cwd, branch: 'main',
  path: `${cwd}/.pi/sessions/${'long-path-'.repeat(16)}${i}.jsonl`,
  messageCount: 252, firstMessage: name, created: '2026-12-01', modified: '2026-12-02',
}));
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  for (const [locale, colorScheme, width, height, label] of [
    ['zh-CN', 'light', 1440, 960, '会话信息'], ['en', 'dark', 1180, 900, 'Session info'],
    ['zh-TW', 'light', 390, 844, '工作階段資訊'],
  ]) {
    const mobile = width < 500;
    const context = await browser.newContext({ locale, colorScheme, viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    await context.addInitScript(lang => {
      localStorage.setItem('pi-locale', lang);
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async value => { window.copied = value; } } });
    }, locale);
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const requests = [], errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname;
      const json = body => route.fulfill({ json: body });
      if (path === '/api/agent/version') return json({ protocolVersion: 1, serverVersion: '0.4.1', piVersion: '1.4.0', capabilities: ['project-session-discovery'] });
      if (path === '/api/agent-backends') return json({ backends: [{ id: 'default', name: 'Test', hasToken: true }] });
      if (path === '/api/cwd/validate') return json({ cwd, projectRoot: '/app', projectKey: cwd });
      if (path === '/api/sessions') return json({ sessions, runningSessionIds: [] });
      if (path === '/api/agent/running') return json({ runningSessionIds: [] });
      if (path === '/api/home') return json({ home: '/home/node' });
      if (path === '/api/models') return json({ models: {}, modelList: [], defaultModel: null });
      if (path.startsWith('/api/files/')) return json({ entries: [] });
      const item = sessions.find(s => path.includes(s.id));
      if (!item) return json({});
      requests.push(path);
      const compressed = item === sessions[1];
      if (path.endsWith('/state')) return json({ running: false, state: {
        contextUsage: { tokens: compressed ? 20000 : 130400, contextWindow: 200000, percent: compressed ? 10 : 65.2 },
      } });
      if (path === `/api/sessions/${item.id}`) return json({
        filePath: item.path, totalActiveMs: 4980000,
        stats: { userMessages: 28, assistantMessages: 126, toolCalls: 98, toolResults: 98, totalMessages: 252,
          tokens: { input: 120000, output: 100000, cacheRead: 1170000, cacheWrite: 10000, total: 1400000 }, cost: 1.2345 },
        context: { messages: [{ role: 'user', content: 'Review session usage', timestamp: 1796613000000 }], entryIds: ['a'], hasMore: false },
      });
      return json({});
    });
    await page.goto(`${base}/?session=demo-0`, { timeout: 60000 });
    const trigger = page.getByRole('button', { name: label, exact: true });
    await page.getByText('Review session usage', { exact: true }).first().waitFor();
    await page.waitForTimeout(600);
    const count = requests.length;
    await trigger.click();
    const panel = page.locator('.session-dash');
    await panel.waitFor();
    await page.waitForTimeout(700);
    assert.match(await panel.innerText(), /65\.2%/);
    assert.match(await panel.innerText(), /90\.0%/);
    const bounds = await panel.evaluate(el => {
      const container = el.closest('.session-info-popover').parentElement;
      return [container.clientHeight, container.getBoundingClientRect().top, container.scrollWidth - container.clientWidth];
    });
    assert.ok(bounds[0] <= (height - bounds[1]) * (mobile ? .60 : .45) + 1);
    assert.equal(bounds[2], 0);
    const columns = await panel.locator('.sd-metrics').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert.equal(columns, mobile ? 2 : 5);
    const ratio = await panel.locator('.sd-capacity i').evaluate(el => el.offsetWidth / el.parentElement.offsetWidth);
    assert.ok(Math.abs(ratio - 0.652) < 0.003);
    assert.equal(await page.locator('html').evaluate(el => el.classList.contains('dark')), colorScheme === 'dark');
    await page.screenshot({ path: `/tmp/session-${locale}.png` });
    const summary = panel.locator('summary');
    if (mobile) await summary.tap(); else await summary.press('Enter');
    const copy = panel.locator('dd').filter({ hasText: '.jsonl' }).getByRole('button');
    await copy.click();
    assert.equal(await page.evaluate(() => window.copied), sessions[0].path);
    assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth));
    assert.deepEqual(requests.slice(count), []);
    await trigger.click();
    await page.locator('textarea').fill('Draft after closing');
    if (!mobile) {
      await Promise.all([
        page.waitForResponse(r => r.url().includes('/demo-1/state')),
        page.getByText(sessions[1].name, { exact: true }).first().click(),
      ]);
      await trigger.click();
      await panel.getByText('10.0%', { exact: true }).waitFor();
      assert.equal(await panel.locator('details').evaluate(el => el.open), false);
      assert.ok(!(await panel.textContent()).includes(sessions[0].path));
    }
    assert.deepEqual(errors, []);
    console.log('PASS', locale, colorScheme, width, bounds);
    await context.close();
  }
} finally { await browser.close(); }
