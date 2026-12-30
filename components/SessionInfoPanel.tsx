import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/hooks/useI18n";
import { copyText } from "@/lib/clipboard";
import type { ContextUsage, SessionStatsInfo } from "@/lib/pi-types";
import { costCoverageKind, type UsageBreakdown } from '@/lib/session-stats';
import type { SessionInfo } from "@/lib/types";

interface Props {
  compact?: boolean;
  model?: string;
  stats: SessionStatsInfo | null;
  contextUsage: ContextUsage | null;
  session: SessionInfo | null;
}

export function sessionCostKey(source: SessionStatsInfo["costSource"]) {
  if (source === "provider") return "providerCost";
  if (source === "estimated") return "estimatedCost";
  if (source === "mixed") return "mixedCost";
  return "totalCost";
}

const USAGE_PAGE_SIZE = 8;
const tokenParts = [
  ['input', 'blue'], ['output', 'purple'], ['cacheRead', 'green'], ['cacheWrite', 'orange'],
] as const;

function UsageDetails({data, status}: {data?:UsageBreakdown; status?:SessionStatsInfo['breakdownState']}) {
  const {t,locale} = useI18n();
  const [modelChoice, setModelChoice] = useState<boolean>();
  // Avoid sorting unbounded model groups on first paint.
  const byModel = modelChoice ?? (data?.byModel.length ?? 0) <= USAGE_PAGE_SIZE;
  const [page,setPage] = useState(0);
  const rows = byModel ? data?.byModel : data?.byPurpose;
  const sorted = useMemo(() => (rows ?? []).map(row => ({row, key:
    'purpose' in row ? row.purpose : row.unattributed ? 'unattributed' : JSON.stringify([row.provider,row.modelId])
  })).sort((a,b)=>b.row.totalTokens-a.row.totalTokens || a.key.localeCompare(b.key)), [rows]);
  const pages = Math.ceil(sorted.length / USAGE_PAGE_SIZE);
  const current = Math.min(page, Math.max(0,pages-1));
  const count = data ? data.costCoverage.knownCount + data.costCoverage.missingCount : 0;
  const total = useMemo(() => sorted.reduce((sum, {row}) => sum + row.totalTokens, 0), [sorted]);
  return <section className="sd-card" data-usage-breakdown>
    <h3 className="sd-heading">{t('usage.details')}<small className="sd-end">{t('usage.scope')}</small></h3>
    {!data ? <span role="status">{t(`usage.${status}`)}</span> : !count ? t('usage.empty') : <>
      <div className="sd-line">
        <button type="button" aria-pressed={byModel} onClick={()=>{setModelChoice(true);setPage(0)}}>{t('usage.models')}</button>
        <button type="button" aria-pressed={!byModel} onClick={()=>{setModelChoice(false);setPage(0)}}>{t('usage.purposes')}</button>
        <span className="sd-end">{t('usage.records',{count})}</span>
      </div>
      {pages > 1 && <div className="sd-line" data-usage-pages>
        <button type="button" disabled={!current} onClick={()=>setPage(current-1)}>{t('usage.previous')}</button>
        <select aria-label={t('usage.page')} value={current} onChange={e=>setPage(Number(e.target.value))}>
          {Array.from({length:pages},(_,i)=><option key={i} value={i}>{i+1} / {pages}</option>)}
        </select>
        <button type="button" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>{t('usage.next')}</button>
      </div>}
      {sorted.slice(current*USAGE_PAGE_SIZE,(current+1)*USAGE_PAGE_SIZE).map(({key,row}) =>
        <div className="sd-usage-row" key={key}>
          <div className="sd-line">
            <b><bdi>{'purpose' in row ? t(`usage.${row.purpose}`) : row.unattributed ? t('usage.unattributed') : `${row.provider} / ${row.modelId}`}</bdi></b>
            <span className="sd-end">{row.totalTokens.toLocaleString(locale)} Token · {total ? `${(100 * row.totalTokens / total).toFixed(1)}%` : '—'}</span>
          </div>
          <div className="sd-usage-bar sd-track" aria-hidden="true">
            {tokenParts.map(([k, color]) => <i key={k} data-tone={color} style={{width: `${total ? 100 * row[k] / total : 0}%`}} />)}
          </div>
          <div className="sd-legend">{tokenParts.map(([k, color]) => <div key={k} data-tone={color}>{t(`session.${k}`)} <b>{row[k].toLocaleString(locale)}</b></div>)}</div>
          <div className="sd-foot">{t('usage.records',{count:row.usageCount})} · {row.costSource && t(`session.${sessionCostKey(row.costSource)}`)} {row.cost === undefined ? '—' : `$${row.cost.toFixed(4)}`}
            {row.missingCostCount > 0 && <> · {t('usage.missing',{count:row.missingCostCount})}</>}
          </div>
        </div>)}
    </>}
  </section>;
}

function duration(ms: number | undefined) {
  if (ms == null) return "—";
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  if (minutes >= 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  return minutes ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

export function CopyValue({ label, value }: { label: string; value: string }) {
  const { t } = useI18n();
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(""), 1400);
    return () => clearTimeout(timer);
  }, [feedback]);
  return <button type="button" title={t("session.copy", { value: label })}
    onClick={() => void copyText(value).then(() => setFeedback("session.copied"), () => setFeedback("session.copyFailed"))}>
    <span aria-live="polite">{feedback ? t(feedback) : t("session.copyAction")}</span>
  </button>;
}

export function SessionInfoPanel({ stats, contextUsage, session, compact, model }: Props) {
  const { t, locale } = useI18n();
  if (!stats) return <p className="session-dash-empty">{t("session.load")}</p>;
  const number = (value: number) => value.toLocaleString(locale);
  const ctx = contextUsage ?? stats.contextUsage;
  const capacity = ctx?.contextWindow;
  const used = ctx?.tokens;
  const known = capacity != null && capacity > 0 && used != null;
  const percent = ctx?.percent ?? (known ? 100 * used / capacity : null);
  const tone = percent == null ? undefined : percent >= 90 ? "red" : percent >= 80 ? "orange" : percent >= 60 ? "blue" : "green";
  const { input, output, cacheRead, cacheWrite, total } = stats.tokens;
  const denominator = input + cacheRead + cacheWrite;
  const hitRate = denominator ? cacheRead * 100 / denominator : null;
  const breakdown = stats.usageBreakdown;
  const coverage = costCoverageKind(breakdown?.costCoverage);
  const costKey = sessionCostKey(stats.costSource);
  const costText = !stats.breakdownState && coverage !== 'missing' && coverage !== 'empty' && Number.isFinite(stats.cost) ? `$${stats.cost.toFixed(4)}` : '—';
  const chartTotal = denominator + output;
  const position = (value: number) => `${100 * value / chartTotal}%`;
  const metrics = [
    ["user", number(stats.userMessages), "green"], ["assistant", number(stats.assistantMessages), "blue"],
    ["toolCalls", number(stats.toolCalls), "purple"], ["totalActive", duration(stats.totalActiveMs), "teal"],
    [costKey, costText, "orange"],
  ];
  const rate = (value: number | null) => value == null ? "—" : `${value.toFixed(1)}%`;
  if (compact) {
    const group = (title: string, fields: [string, string | undefined, boolean?][]) => (
      <section><h3>{t(`session.${title}`)}</h3><dl>{fields.map(([key, value, copy]) => value && (
        <div key={key}><dt>{t(`session.${key}`)}</dt><dd>{value}
          {copy && <CopyValue label={t(`session.${key}`)} value={value} />}
        </dd></div>
      ))}</dl></section>
    );
    return <div className="session-summary">
      <div>{group('infoSection', [
        ['name', stats.sessionName ?? session?.name], ['file', stats.sessionFile || t('session.inMemory'), !!stats.sessionFile],
        ['id', stats.sessionId, true], ['totalActive', stats.totalActiveMs ? duration(stats.totalActiveMs) : undefined],
      ])}
      {session && group('projectSection', [
        ['projectDir', session.projectRoot ?? session.cwd, true], ['gitBranch', session.branch, true],
        ['gitWorktree', session.isWorktree ? session.cwd : undefined, true],
      ])}</div>
      {group('messages', [['user', number(stats.userMessages)], ['assistant', number(stats.assistantMessages)],
        ['toolCalls', number(stats.toolCalls)], ['toolResults', number(stats.toolResults)], ['total', number(stats.totalMessages)]])}
      {group('tokens', [['input', number(input)], ['output', number(output)],
        ['cacheRead', cacheRead ? number(cacheRead) : undefined], ['cacheWrite', cacheWrite ? number(cacheWrite) : undefined],
        ['total', number(total)], [costKey, coverage === 'partial' ? `${t('usage.known')} · ${costText}` : costText],
        ['context', capacity ? `${rate(percent)} / ${number(capacity)}` : undefined],
        ['cacheHitRate', cacheRead || cacheWrite ? rate(hitRate) : undefined]])}
    </div>;
  }
  const short = (n: number) => n < 1000 ? number(n) : new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  return <section className="session-dash" aria-label={t("session.overview")}>
    <div className="sd-card">
      <h3 className="sd-heading">{t('session.overview')}<small className="sd-end">{t('session.totalMessages')} · {number(stats.totalMessages)}</small></h3>
      <div className="sd-metrics">
      {metrics.map(([key, value, color]) => <div key={key} data-tone={color}>
        <strong>{value}</strong><span>{color === 'orange' && coverage === 'partial' && `${t('usage.known')} · `}{t(`session.${key}`)}
          {color === 'orange' && !!breakdown?.costCoverage.missingCount && <> · {t('usage.missing',{count:breakdown.costCoverage.missingCount})}</>}</span>
      </div>)}
      </div>
      <div className="sd-foot">{t('session.toolResults')} · {number(stats.toolResults)}</div>
    </div>
    <div className="sd-analysis">
      <div className="sd-card sd-capacity" data-tone={tone}>
        <h3 className="sd-heading">{t('session.currentContext')}<small className="sd-end">{model}</small></h3>
        <div className="sd-line">
          <strong>{used == null ? '—' : short(used)}</strong> / {capacity ? short(capacity) : '—'} tokens
          <strong className="sd-end">{rate(percent)}</strong>
        </div>
        <div className="sd-track" aria-hidden="true">{percent != null && <i style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />}</div>
        <div className="sd-line sd-foot">
          <span>{used == null ? '—' : number(used)} / {capacity ? number(capacity) : '—'}</span>
          <span className="sd-end">{t('session.remaining')} {known ? number(Math.max(0, capacity - used)) : '—'}</span>
        </div>
      </div>
      <div className="sd-card">
        <h3 className="sd-heading">{t('session.totalTokens')}<small className="sd-end">{t('session.cacheHitRate')} <b>{rate(hitRate)}</b></small></h3>
        <div className="sd-distribution">
          <div className="sd-ring" aria-hidden="true" style={{ background: chartTotal > 0 ? `conic-gradient(
            var(--accent) ${position(input)}, #9360dd 0 ${position(input + output)},
            #16a36a 0 ${position(input + output + cacheRead)}, #ea8b25 0)` : undefined }}>
            <strong>{short(total)}</strong>
          </div>
          <div className="sd-legend">{tokenParts.map(([key, color]) =>
            <div key={key} data-tone={color}>{t(`session.${key}`)} <b title={number(stats.tokens[key])}>{short(stats.tokens[key])}</b>
              <small>{rate(chartTotal ? 100 * stats.tokens[key] / chartTotal : null)}</small>
            </div>)}</div>
        </div>
        <div className="sd-line sd-foot">{t('session.total')}<b className="sd-end">{number(total)}</b></div>
      </div>
    </div>
    {(stats.breakdownState || breakdown) && <UsageDetails data={breakdown} status={stats.breakdownState}/>}
  </section>;
}
