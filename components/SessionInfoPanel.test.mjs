import assert from 'node:assert/strict';
import test from 'node:test';
import { createJiti } from 'jiti';

const jiti = createJiti(import.meta.url, { jsx: { runtime: 'automatic' }, tsconfigPaths: true });
const { createElement: h } = await jiti.import('react');
const { renderToStaticMarkup } = await jiti.import('react-dom/server');
const { I18nProvider } = await jiti.import('@/hooks/useI18n');
const { SessionInfoPanel } = await jiti.import('./SessionInfoPanel.tsx');
test('missing, empty, zero and legacy are distinct',()=>{
  const block = (knownCount,missingCount) => {
    const bucket={input:300,output:30,cacheRead:0,cacheWrite:0,totalTokens:330,usageCount:knownCount+missingCount,missingCostCount:missingCount,
      ...(knownCount?{cost:0,costSource:'provider'}:{})};
    return {scope:'session_file_all_entries',costCoverage:{knownCount,missingCount},byModel:bucket.usageCount?[{...bucket,unattributed:true}]:[],byPurpose:bucket.usageCount?[{...bucket,purpose:'tool'}]:[]};
  };
  const html=(k,m)=>render(null,{usageBreakdown:block(k,m)});
  assert.doesNotMatch(html(0,2),/\$0\.0000/);
  assert.doesNotMatch(render(null,{breakdownState:'pending'}),/\$0\.0000/);
  assert.doesNotMatch(render(null,{breakdownState:'stale'}),/\$0\.0000/);
  assert.match(html(1,0),/\$0\.0000/);
  assert.match(html(0,0),/No usage records/);
  assert.match(html(1,1),/Known cost/);
  assert.match(html(1,1),/Unattributed/);
  assert.match(html(1,1),/class="sd-usage-bar sd-track"/);
  assert.doesNotMatch(html(1,1),/<details|Session and project details/);
  assert.doesNotMatch(render(),/data-usage-breakdown/);
});
test('large model sets open on the small purpose chart without enumerating models',()=>{
  const byModel = Array(10001);
  Object.defineProperty(byModel,0,{get(){throw Error('unexpected model scan');}});
  const html=render(null,{usageBreakdown:{scope:'session_file_all_entries',costCoverage:{knownCount:10001,missingCount:0},
    byModel,byPurpose:[{purpose:'conversation',usageCount:10001,input:0,output:0,cacheRead:0,cacheWrite:0,totalTokens:0,missingCostCount:0,cost:0,costSource:'provider'}]}});
  assert.match(html,/sd-usage-bar/);
  assert.doesNotMatch(html,/NaN|Infinity|<details/);
});
const snapshot = { percent: 65.2, tokens: 130400, contextWindow: 200000 };
const stats = {
  sessionId: 'abc', userMessages: 28, assistantMessages: 126, toolCalls: 98,
  toolResults: 98, totalMessages: 252, cost: 0, contextUsage: snapshot,
  tokens: { input: 120000, output: 100000, cacheRead: 1170000, cacheWrite: 10000, total: 1400000 },
};
function render(contextUsage = null, overrides = {}) {
  return renderToStaticMarkup(h(I18nProvider, null, h(SessionInfoPanel, {
    stats: { ...stats, ...overrides }, contextUsage, session: null,
  })));
}

test('separates current capacity from lifetime tokens and excludes output from cache ratio', () => {
  const html = render();
  assert.match(html, /90\.0%/);
  assert.match(html, /69,600/);
  assert.match(html, /1,400,000/);
  assert.match(html, /\$0\.0000/);
  assert.doesNotMatch(html, /Copy file path/);
});

test('dashboard retains the RPC cost source, including zero and legacy costs', () => {
  for (const [costSource, label] of [
    ['provider', 'Provider-reported cost'], ['estimated', 'Estimated cost'],
    ['mixed', 'Total cost (includes estimates)'], [undefined, 'Total cost'],
  ]) {
    const html = render(null, { costSource });
    assert.match(html, /\$0\.0000/);
    assert.ok(html.includes(`>${label}<`), label);
  }
});

test('unknown live usage supersedes snapshot, missing cost and zero denominator stay unknown', () => {
  const html = render({ ...snapshot, tokens: null, percent: null }, {
    cost: undefined, tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
  });
  assert.match(html, /—/);
  assert.doesNotMatch(html, /NaN|Infinity|\$0|65\.2%|69,600|0\.0%/);
});

test('context warnings change at 60/80/90, and overflow cannot produce negative remaining tokens', () => {
  for (const [percent, tone] of [[59, 'green'], [60, 'blue'], [80, 'orange'], [90, 'red'], [101, 'red']]) {
    const html = render({ percent, contextWindow: 100, tokens: percent });
    assert.ok(html.includes(`data-tone="${tone}"`));
    assert.doesNotMatch(html, />-1</);
  }
});
