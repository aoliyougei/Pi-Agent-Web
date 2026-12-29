// Run next to pi111/api.mjs in the disposable Chromium peer. No HTTP interception.
import assert from 'node:assert/strict';
import { chromium } from '/tmp/web-browser/node_modules/playwright/index.mjs';
import { api, cmd, ask, ctl, idle, make, detail, tools, web, cwd, wait } from './api.mjs';
const legacy = process.argv[2] === 'legacy';
await api('cwd/validate', { cwd });
assert.equal((await api('subagents/settings')).enabled, false);
const id = await make('joint', ['read']);
await cmd(id, 'set_auto_compaction', { enabled: false });
await ask(id, 'agent-start');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1550, height: 940 } });
page.setDefaultTimeout(12000);
const errors = [], puts = [], reloads = [];
page.on('pageerror', e => errors.push(e.name));
page.on('request', req => {
  if (req.method() === 'PUT' && req.url() === web+'/subagents/settings') puts.push(req.postDataJSON().enabled);
  if (req.method() === 'POST' && req.url() === web+'/agent/'+id && req.postDataJSON().type === 'reload') reloads.push(Date.now());
});
const button = name => page.getByRole('button', { name, exact: true });
const toggle = checked => page.getByRole('switch', { name: 'Enable Pi Web built-in sub-agents', checked, disabled: false });
const open = async () => {
  await page.goto(web.slice(0,-4)+'/?session='+id);
  await page.getByText('echo:agent-start', { exact: true }).first().waitFor();
};
async function settings(enabled) {
  const read = page.waitForResponse(r => r.url() === web+'/subagents/settings' && r.request().method() === 'GET');
  await button('Settings').click();
  await button('Sub-agents').click();
  const r = await read;
  assert.equal(r.status(), 200);
  assert.equal((await r.json()).enabled, enabled);
  await toggle(enabled).waitFor();
  assert.equal(await button('Sub-agents').getAttribute('aria-current'), 'page');
  console.log('settings GET', r.status(), enabled, 'observed PUTs', puts.length);
}
async function change(enabled) {
  const saved = page.waitForResponse(r => r.url() === web+'/subagents/settings' && r.request().method() === 'PUT');
  await toggle(!enabled).click();
  const r = await saved;
  assert.equal(r.status(), 200);
  assert.equal((await r.json()).enabled, enabled);
  await toggle(enabled).waitFor();
  await button('Reload session').waitFor();
  assert.equal((await api('subagents/settings')).enabled, enabled);
  console.log('UI PUT', r.status(), enabled, 'manual reload offered');
}
async function reload() {
  const done = page.waitForResponse(r => r.url() === web+'/agent/'+id && r.request().method() === 'POST' && r.request().postDataJSON().type === 'reload');
  await button('Reload session').click();
  const r = await done;
  assert.equal(r.status(), 200);
  assert.equal((await r.json()).success, true);
  await page.locator('.agents-feature-reload-notice').waitFor({ state: 'hidden' });
  await page.keyboard.press('Escape');
  console.log('UI reload', r.status(), reloads.length);
}
async function check(sid, enabled) {
  const active = await tools(sid);
  const reserved = ['Agent', 'get_subagent_result', 'steer_subagent'].filter(n => active.includes(n));
  assert.deepEqual(reserved, enabled ? ['Agent', 'get_subagent_result', 'steer_subagent'] : legacy ? ['Agent'] : []);
  assert.equal(active.includes('legacy_marker'), legacy && !enabled);
  assert.ok(active.includes('new_tool'));
  console.log('reserved', sid, reserved, 'legacy marker', active.includes('legacy_marker'));
}
try {
  await page.addInitScript(({id,cwd}) => localStorage.setItem('pi-web:session-cwd:default', JSON.stringify({[id]:cwd})), {id,cwd});
  await open(); await check(id, false); await settings(false); assert.deepEqual(puts, []);
  await change(true); assert.equal(reloads.length, 0); await reload();
  await check(id, true); await check(await make('joint',['read']), true);
  assert.deepEqual(await tools(await make()), []);
  const before = (await ctl('fixture')).pid;
  const after = (await ctl('restart', true)).pid;
  assert.notEqual(after, before);
  console.log('Chat only empty; PID', before, '->', after);
  await api('cwd/validate', {cwd}); await check(id, true); await open(); await settings(true);
  assert.deepEqual(puts, [true]); await page.keyboard.press('Escape');
  await ctl('child', true);
  const input = page.locator('textarea:visible').last();
  await input.fill('delegate'); await input.press('Enter');
  await wait(async () => (await ctl('gate-state')).waiting > 0);
  await settings(true); await change(false); assert.equal(reloads.length, 1);
  assert.ok((await ctl('gate-state')).waiting > 0);
  await ctl('release', true); await idle(id);
  const result = (await detail(id)).context.messages.findLast(m => m.role === 'toolResult');
  assert.equal(result.isError, false);
  assert.ok(result.content[0].text.includes('r2-child-task'));
  const child = result.details.sessionId;
  const run = (await api('subagents/'+child)).run;
  assert.equal(run.status, 'completed'); assert.equal(run.parentSessionId, id);
  console.log('in-flight child completed', child, 'parent', id);
  const stale = (await ask(id,'delegate')).findLast(m => m.role === 'toolResult');
  assert.ok(stale.isError); assert.match(stale.content[0].text, /disabled/);
  await reload(); await check(id, false);
  await page.reload(); await button('Agents').click();
  await page.getByText('r2 child', {exact:true}).first().waitFor();
  assert.equal((await api('subagents/'+child)).run.status, 'completed');
  await open(); await settings(false);
  assert.deepEqual(puts, [true,false]); assert.equal(reloads.length, 2); assert.deepEqual(errors, []);
  console.log('PASS stale call rejected; child visible and readable after reload; two UI PUTs and two manual reloads; legacy', legacy);
} finally {
  await ctl('release', true);
  await browser.close();
  if ((await api('subagents/settings')).enabled) await api('subagents/settings', { enabled: false }, 'PUT');
}
