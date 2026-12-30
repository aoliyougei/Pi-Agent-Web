import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SessionActivityAnalytics } from '@aoliyougei/pi-agent-contract';
import { useI18n } from '@/hooks/useI18n';
import { getSelectedBackendId } from '@/lib/agent-backend-selection';
import { activityErrorKey, isSessionActivity } from '@/lib/session-activity';
import { sessionFetch, sessionScope } from '@/lib/session-scope';
import { CopyValue } from './SessionInfoPanel';

type Tab = 'overview' | 'tools' | 'files';
type Result = SessionActivityAnalytics | 'loading' | { error: string };

export function SessionActivity({ id, children }: { id: string; children: ReactNode }) {
  const { t, locale } = useI18n();
  const [supported, setSupported] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');
  const [result, setResult] = useState<Result>();
  const request = useRef<AbortController | null>(null);
  const backend = getSelectedBackendId();
  useEffect(() => {
    if (!id) return;
    let active = true;
    sessionScope.hasAnalytics().then(ok => { if (active) setSupported(ok); }).catch(() => {});
    return () => { active = false; request.current?.abort(); };
  }, [backend, id]);

  async function load() {
    if (request.current || backend !== getSelectedBackendId()) return;
    const controller = new AbortController();
    request.current = controller;
    setResult('loading');
    try {
      const response = await sessionFetch(`/api/sessions/${encodeURIComponent(id)}/analytics`, {
        signal: controller.signal, cache: 'no-store', headers: { accept: 'application/json' },
      });
      const data = await response.json().catch(() => null);
      if (controller.signal.aborted || backend !== getSelectedBackendId()) return;
      if (!response.ok) setResult({ error: activityErrorKey(response.status, data?.code ?? data?.error?.code) });
      else setResult(isSessionActivity(data, id) ? data : { error: 'unavailable' });
    } catch {
      if (!controller.signal.aborted && backend === getSelectedBackendId()) setResult({ error: 'unavailable' });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  if (!supported) return children;
  const data = result && result !== 'loading' && !('error' in result) ? result : null;
  return <>
    <div className="activity-nav" role="group" aria-label={t('session.title')}>
      {(['overview', 'tools', 'files'] as const).map(key => <button key={key} type="button" aria-pressed={tab === key}
        onClick={() => { setTab(key); if (key !== 'overview' && !result) void load(); }}>
        {t(key === 'overview' ? 'session.overview' : `activity.${key}`)}
      </button>)}
      {tab !== 'overview' && <button type="button" className="sd-end" disabled={result === 'loading'} onClick={load}>{t('sidebar.refresh')}</button>}
    </div>
    {tab === 'overview' ? children : <div className="session-dash activity-panel">
      {result === 'loading' && <div role="status">{t('sidebar.loading')}</div>}
      {result && result !== 'loading' && 'error' in result && <div role="alert">{t(`activity.${result.error}`)}</div>}
      {data && <>
        <div className="sd-line">{t('activity.scope')}<time className="sd-end" dateTime={data.snapshotAt}>
          {t('activity.snapshot')} {new Date(data.snapshotAt).toLocaleString(locale)}
        </time></div>
        {!data.complete && <div role="status" className="activity-partial">{t(`activity.${data.incompleteReason}`, { count: data.diagnostics.skippedEntries })}</div>}
        <ActivityTable data={data} files={tab === 'files'} />
      </>}
    </div>}
  </>;
}

const operations = ['reads', 'edits', 'writes'] as const;
function ActivityTable({ data, files }: { data: SessionActivityAnalytics; files: boolean }) {
  const { t, locale } = useI18n();
  const n = (value: number) => value.toLocaleString(locale);
  const { files: f, tools: u } = data;
  const labels = files ? ['unique', ...operations] : ['calls', 'success', 'errors', 'unresolved'];
  const values = files ? [f.uniqueFiles, ...operations.map(k => f[k].attempts)] : [u.total, u.success, u.errorResults, u.unresolved];
  const confirmed = u.success + u.errorResults;
  return <>
    <div className="sd-metrics">{labels.map((key, i) => <div key={key} data-tone={['blue', 'green', 'orange', 'purple'][i]}>
      <strong>{n(values[i])}</strong>{t(`activity.${key}`)}
    </div>)}</div>
    <div className="sd-line">
      {files ? <>{t('activity.fileNote')} · {t('activity.successFiles')} {n(f.uniqueSuccessfulFiles)} · {t('activity.unattributed')} {n(f.unattributedOperations)}</> : <>
        {t('activity.toolNote')}
        {u.pending !== undefined && <span>{t('activity.pending')} {n(u.pending)}</span>}
        {data.complete && <b className="sd-end">{t('activity.rate')} {confirmed ? `${(100 * u.success / confirmed).toFixed(1)}%` : '—'}</b>}
      </>}
    </div>
    <table>
      <thead><tr><th>{t(files ? 'activity.path' : 'activity.tool')}</th>
        {labels.slice(files ? 1 : 0).map(key => <th key={key}>{t(`activity.${key}`)}</th>)}
      </tr></thead>
      <tbody>{files ? f.byPath.map(row => <tr key={JSON.stringify([row.workspaceId, row.path])}>
        <th scope="row"><small>{row.workspaceId}</small> <CopyValue label={t('activity.path')} value={row.path} /><div dir="auto">{row.path}</div></th>
        {operations.map(k => <td key={k}>{row[k].attempts ? `${n(row[k].success)}/${n(row[k].attempts)}` : '—'}</td>)}
      </tr>) : u.byName.map(row => <tr key={JSON.stringify(row.name)}>
        <th scope="row"><bdi>{row.name ?? t('activity.unknown')}</bdi>
          {data.complete && u.total > 0 && <div className="sd-track" aria-hidden="true"><i data-tone="blue" style={{ width: `${100 * row.calls / u.total}%` }} /></div>}
        </th>
        <td>{n(row.calls)}</td><td>{n(row.success)}</td><td>{n(row.errorResults)}</td><td>{n(row.unresolved)}</td>
      </tr>)}</tbody>
    </table>
    {(files ? !f.uniqueFiles : !u.total) && <div>{t('activity.empty')}</div>}
    {files && f.byPathTruncated && <div>{t('activity.moreFiles', { count: f.uniqueFiles - f.byPath.length })}</div>}
    {!files && u.byNameTruncated && u.otherCalls !== undefined && <div>{t('activity.moreCalls', { count: u.otherCalls })}</div>}
  </>;
}
