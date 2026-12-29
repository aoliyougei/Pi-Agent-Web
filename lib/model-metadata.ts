interface Rates { input: number; output: number; cacheRead: number; cacheWrite: number }
interface Tier extends Rates { inputTokensAbove: number }
interface ModelPricing extends Rates {
  currency: 'USD'; unitTokens: 1000000; imageOutput?: number; tiers?: Tier[];
}
export interface ModelMetadata {
  type?: 'chat'; contextWindow?: number; maxTokens?: number; input?: string[];
  reasoning?: boolean; label?: string; rank?: number; providerRecommended?: boolean;
  pricing?: ModelPricing;
}

function rate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}
function rates(value: unknown): Rates | undefined {
  if (!value || typeof value !== 'object') return;
  const {input, output, cacheRead, cacheWrite} = value as Rates;
  if (rate(input) && rate(output) && rate(cacheRead) && rate(cacheWrite)) return {input, output, cacheRead, cacheWrite};
}
function pricing(value: ModelPricing): ModelPricing | undefined {
  const base = rates(value);
  if (!base || value.currency !== 'USD' || value.unitTokens !== 1000000) return;
  const result: ModelPricing = {...base, currency:'USD', unitTokens:1000000};
  if (value.imageOutput !== undefined) {
    if (!rate(value.imageOutput)) return;
    result.imageOutput = value.imageOutput;
  }
  if (value.tiers !== undefined) {
    if (!Array.isArray(value.tiers)) return;
    const tiers: Tier[] = [];
    const seen = new Set<number>();
    for (const tier of value.tiers) {
      const prices = rates(tier);
      if (!prices || !rate(tier.inputTokensAbove) || !Number.isSafeInteger(tier.inputTokensAbove) || seen.has(tier.inputTokensAbove)) return;
      seen.add(tier.inputTokensAbove);
      tiers.push({...prices, inputTokensAbove:tier.inputTokensAbove});
    }
    result.tiers = tiers.sort((a,b) => a.inputTokensAbove - b.inputTokensAbove);
  }
  return result;
}
export function readModelMetadata(value: unknown): ModelMetadata | undefined {
  if (!value || typeof value !== 'object') return;
  const raw = value as ModelMetadata;
  if (raw.type !== undefined && raw.type !== 'chat') return;
  const result: ModelMetadata = {};
  for (const key of ['contextWindow','maxTokens'] as const) {
    const n = raw[key];
    if (n && n > 0 && Number.isSafeInteger(n)) result[key] = n;
  }
  const input = Array.isArray(raw.input) && raw.input.filter(x => x === 'text' || x === 'image');
  if (input && input.length) result.input = [...new Set(input)];
  if (typeof raw.reasoning === 'boolean') result.reasoning = raw.reasoning;
  if (raw.providerRecommended === true) result.providerRecommended = true;
  if (typeof raw.label === 'string') {
    const label = raw.label.replace(/\p{Cc}/gu,'').trim().slice(0,80);
    if (label) result.label = label;
  }
  const prices = raw.pricing && pricing(raw.pricing);
  if (prices) result.pricing = prices;
  return Object.keys(result).length ? result : undefined;
}
