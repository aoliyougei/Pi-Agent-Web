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
const analytics = process.env.ANALYTICS === '1';
const zero = { attempts: 0, success: 0, errors: 0, unresolved: 0 };
const read = { ...zero, attempts: 1, success: 1 };
const snapshot = {
  sessionId: 'demo-0', source: 'runtime', scope: 'session_file_all_entries', complete: true,
  snapshotAt: '2026-12-29T08:30:15.123Z',
  tools: { total: 98, success: 91, errorResults: 6, unresolved: 1, pending: 1,
    byName: [
      { name: 'docker_container_exec', calls: 75, success: 70, errorResults: 4, unresolved: 1 },
      { name: 'web_search', calls: 21, success: 19, errorResults: 2, unresolved: 0 },
      { name: 'read', calls: 2, success: 2, errorResults: 0, unresolved: 0 },
    ], byNameTruncated: false },
  files: { uniqueFiles: 2, uniqueSuccessfulFiles: 2, reads: { ...read, attempts: 2, success: 2 }, edits: zero, writes: zero,
    unattributedOperations: 0, byPathTruncated: false, byPath: ['ssh-1', 'ssh-2'].map(workspaceId => ({
      workspaceId, workspaceKind: 'ssh', path: '/srv/project/src/App.tsx', reads: read, edits: zero, writes: zero,
    })) },
  diagnostics: { malformedCalls: 0, duplicateResults: 0, orphanResults: 0, ambiguousCalls: 0, skippedEntries: 0 },
};
const large = {
  ...snapshot,
  tools: { total: 1610, success: 1562, errorResults: 48, unresolved: 0, byNameTruncated: true, otherCalls: 10,
    byName: [
      { name: 'custom:tool', calls: 1011, success: 981, errorResults: 30, unresolved: 0 },
      { name: 'read', calls: 300, success: 298, errorResults: 2, unresolved: 0 },
      { name: 'edit', calls: 232, success: 216, errorResults: 16, unresolved: 0 },
      { name: 'write', calls: 57, success: 57, errorResults: 0, unresolved: 0 },
    ] },
  files: { uniqueFiles: 198, uniqueSuccessfulFiles: 196, unattributedOperations: 0, byPathTruncated: true,
    reads: { ...zero, attempts: 300, success: 298, errors: 2 }, edits: { ...zero, attempts: 232, success: 216, errors: 16 }, writes: { ...zero, attempts: 57, success: 57 },
    byPath: Array.from({ length: 100 }, (_, i) => ({ workspaceKind: 'local', workspaceId: 'local-1',
      path: `${cwd}/${'nested/'.repeat(12)}Component${i}.tsx`, reads: { ...read, attempts: 2, success: 2 },
      edits: { ...zero, attempts: 2, success: i < 16 ? 1 : 2, errors: i < 16 ? 1 : 0 }, writes: i < 57 ? read : zero })),
  },
};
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
    const initial = Promise.withResolvers();
    const delayed = Promise.withResolvers();
    const activityRequests = () => requests.filter(p => p.endsWith('/analytics'));
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname;
      const json = body => route.fulfill({ json: body });
      if (path === '/api/agent/version') return json({ protocolVersion: 1, serverVersion: '0.4.1', piVersion: '1.4.0', capabilities: analytics ? ['project-session-discovery', 'session-activity-analytics'] : ['project-session-discovery'] });
      if (path === '/api/agent-backends') return json({ backends: [{ id: 'default', name: 'Test', hasToken: true }] });
      if (path === '/api/cwd/validate') return json({ cwd, projectRoot: '/app', projectKey: cwd });
      if (path === '/api/sessions') return json({ sessions, runningSessionIds: [] });
      if (path === '/api/agent/running') return json({ runningSessionIds: [] });
      if (path === '/api/home') return json({ home: '/home/node' });
      if (path === '/api/models') return json({ models: {}, modelList: [], defaultModel: null });
      if (path.startsWith('/api/files/')) return json({ entries: [{ name: 'panel-demo.txt', isDir: false, size: 4 }], content: 'demo', language: 'text' });
      const item = sessions.find(s => path.includes(s.id));
      if (!item) return json({});
      requests.push(path);
      if (path.endsWith('/analytics')) {
        assert.equal(new URL(route.request().url()).searchParams.get('cwd'), cwd);
        const n = activityRequests().length;
        if (n === 1) return initial.promise.then(() => json(snapshot));
        if (n === 2) return route.fulfill({ status: 429, json: { error: { code: 'analytics_busy' } } });
        if (n === 3) return json({ ...snapshot, complete: false, incompleteReason: 'incomplete_tail',
          diagnostics: { ...snapshot.diagnostics, skippedEntries: 1 } });
        if (n === 4) return json(large);
        if (n === 5) return json({ ...snapshot,
          tools: { total: 0, success: 0, errorResults: 0, unresolved: 0, byNameTruncated: false, byName: [] },
          files: { uniqueFiles: 0, uniqueSuccessfulFiles: 0, reads: zero, edits: zero, writes: zero, unattributedOperations: 0, byPathTruncated: false, byPath: [] },
        });
        if (n === 6) return delayed.promise.then(() => json(snapshot));
        return json({ ...snapshot, sessionId: item.id });
      }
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
    const info = page.locator('.session-info-popover');
    await info.locator('.session-summary').waitFor();
    assert.equal(await info.locator('.activity-nav,.sd-metrics').count(), 0);
    assert.match(await info.innerText(), /1,400,000/);
    await page.waitForTimeout(400);
    await info.screenshot({ path: `/tmp/info-${locale}.png` });
    await info.locator('dd').filter({ hasText: '.jsonl' }).getByRole('button').click();
    assert.equal(await page.evaluate(() => window.copied), sessions[0].path);
    await trigger.click();
    const side = page.locator('#file-panel');
    const toggle = page.locator('button[aria-controls="file-panel"]').first();
    await toggle.click();
    await side.locator('.panel-start').waitFor();
    await page.waitForTimeout(300);
    await side.screenshot({ path: `/tmp/start-${locale}.png` });
    assert.deepEqual(activityRequests(), [], 'chat, summary and Start must not load activity');
    await side.locator('.panel-context').click();
    const panel = side.locator('section.session-dash');
    await panel.waitFor();
    await page.waitForTimeout(700);
    assert.match(await panel.innerText(), /65\.2%/);
    assert.match(await panel.innerText(), /90\.0%/);
    const bounds = await panel.evaluate(el => {
      const container = el.closest('.context-workspace');
      return [container.clientHeight, container.getBoundingClientRect().top, container.scrollWidth - container.clientWidth];
    });
    assert.ok(bounds[0] > height * .75);
    assert.match(await panel.locator('.sd-ring').innerText(), /1\.4M/);
    assert.match(await panel.locator('.sd-distribution').innerText(), /83\.6%/);
    assert.equal(bounds[2], 0);
    const columns = await panel.locator('.sd-metrics').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert.ok(columns >= 2);
    const ratio = await panel.locator('.sd-capacity i').evaluate(el => el.offsetWidth / el.parentElement.offsetWidth);
    assert.ok(Math.abs(ratio - 0.652) < 0.003);
    assert.equal(await page.locator('html').evaluate(el => el.classList.contains('dark')), colorScheme === 'dark');
    await page.screenshot({ path: `/tmp/session-${locale}.png` });
    const tabs = page.locator('.activity-nav button');
    if (analytics) {
      assert.deepEqual(activityRequests(), ['/api/sessions/demo-0/analytics'], 'opening Context loads both cards once');
      assert.equal(await side.locator('[data-activity] [role=status]').count(), 2);
      assert.equal(await side.locator('[data-activity] button').count(), 0);
      assert.ok(await tabs.last().isDisabled());
      if (mobile) await tabs.nth(2).tap();
      else await tabs.nth(1).click();
      initial.resolve();
      await page.getByText('docker_container_exec', { exact: true }).waitFor();
      assert.ok(await side.locator('[data-activity="files"] input').isVisible());
      const tools = side.locator('[data-activity="tools"]');
      const files = side.locator('[data-activity="files"]');
      await panel.locator('.sd-ring').waitFor();
      await tools.locator('select').selectOption('rate');
      assert.match(await tools.locator('tbody tr').first().innerText(), /read/);
      await tools.locator('input').fill('DOCKER');
      assert.equal(await tools.locator('tbody tr').count(), 1);
      await tools.locator('input').fill('');
      await page.screenshot({ path: `/tmp/tools-${locale}.png` });
      await tabs.nth(2).click();
      await files.locator('input').fill('ssh-2');
      assert.equal(await files.locator('.activity-file').count(), 1);
      assert.equal(await files.locator('.activity-file summary [data-tone]').first().innerText(), '1/1');
      const fileOrder = await files.locator('.act-path bdi').evaluate(el => el.firstElementChild.getBoundingClientRect().left <= el.lastElementChild.getBoundingClientRect().left);
      assert.ok(fileOrder, 'directory must appear before file name');
      await files.locator('.activity-file summary').click();
      await files.locator('.activity-file button').click();
      assert.equal(await page.evaluate(() => window.copied), '/srv/project/src/App.tsx');
      await files.locator('input').fill('');
      assert.equal(await files.locator('.activity-file').count(), 2);
      await files.locator('[data-filter="edits"]').click();
      assert.equal(await files.locator('.activity-file').count(), 0);
      await files.locator('[data-filter="all"]').click();
      assert.equal(await files.locator('.activity-file').count(), 2);
      assert.ok(await side.locator('.context-workspace').evaluate(el => el.scrollWidth <= el.clientWidth));
      await page.screenshot({ path: `/tmp/files-${locale}.png` });
      assert.equal(requests.filter(p => p.endsWith('/analytics')).length, 1);
      await tabs.last().click();
      await side.locator('[role=alert]').first().waitFor();
      assert.match(await tabs.last().innerText(), /Retry|重试|重試/);
      await tabs.nth(1).click();
      await page.waitForTimeout(350);
      assert.equal(requests.filter(p => p.endsWith('/analytics')).length, 2);
      await tabs.last().click();
      await tools.locator('.activity-partial').waitFor();
      assert.doesNotMatch(await tools.innerText(), /%/);
      assert.equal(requests.filter(p => p.endsWith('/analytics')).length, 3);
      await tabs.last().click();
      await files.getByText(/100 \/ 198/).waitFor();
      await files.locator('.act-more').click();
      assert.equal(await files.locator('.activity-file').count(), 100);
      await files.locator('[data-filter="writes"]').click();
      assert.equal(await files.locator('.activity-file').count(), 57);
      await files.locator('input').fill('Component56.');
      assert.equal(await files.locator('.activity-file').count(), 1);
      await files.locator('input').fill('');
      await files.locator('select').selectOption('edits');
      await files.locator('.activity-file summary').first().press('Enter');
      await files.locator('.act-detail').waitFor();
      assert.match(await files.locator('.activity-file summary').first().innerText(), /1\/2/);
      if (locale === 'zh-CN') {
        await page.setViewportSize({ width: 1800, height });
        const handle = page.locator('[data-resize-handle="right-panel"]');
        await handle.press('Home');
        for (const px of [300, 390, 560, 640, 900]) {
          await side.evaluate((el, w) => el.style.setProperty('--right-panel-width', `${w}px`), px);
          await page.waitForTimeout(350);
          const workspace = side.locator('.context-workspace');
          const [actual, overflow] = await workspace.evaluate(el => [el.clientWidth, el.scrollWidth - el.clientWidth]);
          assert.ok(Math.abs(actual - px) < 3, `${actual} vs ${px}`);
          assert.equal(overflow, 0);
          await tabs.nth(2).click();
          const workspaceLines = await files.locator('.act-path small').first().evaluate(el => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return range.getClientRects().length;
          });
          assert.equal(workspaceLines, 1, `workspace label wraps at ${px}px`);
          await workspace.screenshot({ path: `/tmp/activity-${px}.png` });
          assert.equal(await files.locator('.activity-file').count(), 57);
        }
        await handle.press('Enter');
        await page.setViewportSize({ width, height });
      }
      assert.equal(requests.filter(p => p.endsWith('/analytics')).length, 4);
      await tabs.last().click();
      await files.locator('p').waitFor();
      assert.equal(await files.locator('.activity-file').count(), 0);
      assert.equal(await tools.locator('tbody tr').count(), 0);
      await tabs.first().click();
      assert.equal(await side.locator('.context-workspace').evaluate(el => el.scrollTop), 0);
    } else {
      assert.equal(await tabs.count(), 0);
      assert.deepEqual(activityRequests(), []);
    }
    assert.equal(await panel.locator('details, dd').count(), 0);
    assert.ok(!(await panel.textContent()).includes(sessions[0].path));
    assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth));
    assert.deepEqual(requests.slice(count).filter(p => !p.endsWith('/analytics')), []);
    const aborted = analytics && page.waitForEvent('requestfailed', req => req.url().includes('/analytics'));
    if (analytics) await Promise.all([page.waitForRequest('**/analytics?*'), tabs.last().click()]);
    await side.locator('.panel-home').first().click();
    await side.locator('.panel-start').waitFor();
    if (analytics) {
      await aborted;
      delayed.resolve();
      await side.locator('.panel-context').click();
      await tabs.first().waitFor();
      await side.locator('.activity-file').first().waitFor();
      assert.equal(activityRequests().length, 7, 're-entry starts one fresh request');
      await side.locator('.panel-home').first().click();
    }
    await side.locator('button[aria-controls="file-panel"]').click();
    await page.locator('textarea').fill('Draft after closing');
    if (!mobile) {
      await Promise.all([
        page.waitForResponse(r => r.url().includes('/demo-1/state')),
        page.getByText(sessions[1].name, { exact: true }).first().click(),
      ]);
      await toggle.click();
      await side.locator('.panel-context').click();
      await panel.getByText('10.0%', { exact: true }).waitFor();
      if (analytics) {
        await side.locator('.activity-file').first().waitFor();
        assert.equal(activityRequests().at(-1), '/api/sessions/demo-1/analytics');
      }
      assert.equal(await panel.locator('details').count(), 0);
      assert.ok(!(await panel.textContent()).includes(sessions[0].path));
    }
    if (!mobile) {
      await side.locator('.panel-home').first().click();
      await side.locator('.panel-start button').first().click();
      await page.getByText('panel-demo.txt', {exact:true}).first().click();
      await side.locator('.file-viewer-shell').waitFor();
      await side.locator('.panel-home').last().click();
      await panel.waitFor();
      await side.getByText('panel-demo.txt', {exact:true}).click();
      await side.locator('.file-viewer-shell').waitFor();
    }
    assert.deepEqual(errors, []);
    console.log('PASS', locale, colorScheme, width, bounds);
    await context.close();
  }
} finally { await browser.close(); }
