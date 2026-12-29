import assert from 'node:assert/strict';
import { chromium } from '/tmp/web-browser/node_modules/playwright/index.mjs';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox','--disable-dev-shm-usage'] });
try {
  for (const width of [1440,390,320]) {
    const page = await browser.newPage({ viewport: { width, height: 870 }, serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.name));
    for (const reload of [false,true]) {
      const response = page.waitForResponse(r => new URL(r.url()).pathname === '/api/agent/version', {timeout: 12000});
      await (reload ? page.reload() : page.goto('http://127.0.0.1:30141/?cwd=%2Ftmp%2Fr1-home'));
      assert.equal((await response).status(), 200);
      const versions = ['Pi v1.11.0', 'pi-agent-rpc v0.6.0', 'pi-agent-web v0.2.12'];
      for (const label of versions) await page.getByText(label, {exact:true}).waitFor({timeout:8000});
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({at:new Date(),width,reload,versions,rpc:'fixture',result:'PASS'}));
    }
    await page.close();
  }
} finally { await browser.close(); }
