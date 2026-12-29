import assert from 'node:assert/strict';
import test from 'node:test';
import { readModelMetadata } from './model-metadata.ts';

const zero = { currency: 'USD', unitTokens: 1000000, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
test('rejects incomplete tiers but preserves zero and explicit false', () => {
  assert.equal(readModelMetadata({pricing: zero})?.pricing?.input, 0);
  for (const invalid of [{input:-1}, {output:NaN}, {currency:'EUR'}, {unitTokens:1}, {cacheWrite:undefined},
    {tiers:[{inputTokensAbove:200000}]}, {tiers:[{...zero,inputTokensAbove:-1}]}, {imageOutput:Infinity}]) {
    assert.equal(readModelMetadata({pricing:{...zero,...invalid}})?.pricing, undefined);
  }
  assert.equal(readModelMetadata({pricing:{...zero,tiers:[{...zero,inputTokensAbove:200000}]}}).pricing.tiers[0].inputTokensAbove, 200000);
  const data = readModelMetadata({ reasoning:false, input:['video','image'], label:'\n'+'x'.repeat(250), contextWindow:-1, maxTokens:0, headers:{} });
  assert.equal(data.reasoning,false);
  assert.deepEqual(data.input,['image']);
  assert.ok(data.label.length <= 80 && !data.label.includes('\n'));
  assert.equal(data.headers,undefined);
  assert.equal(data.contextWindow,undefined);
  assert.equal(data.maxTokens,undefined);
  assert.equal(readModelMetadata({rank:0}),undefined);
});
