import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { FileActivityByPath, SessionActivityAnalytics, ToolActivityCounts } from '@aoliyougei/pi-agent-contract';
import { useI18n } from '@/hooks/useI18n';
import { getSelectedBackendId } from '@/lib/agent-backend-selection';
import { getFileName, getRelativeFilePath, normalizeFilePathSlashes } from '@/lib/file-paths';
import { activityErrorKey, isSessionActivity } from '@/lib/session-activity';
import { sessionFetch, sessionScope } from '@/lib/session-scope';
import { getFileIcon } from './FileIcons';
import { CopyValue } from './SessionInfoPanel';

type Result = SessionActivityAnalytics | 'loading' | { error: string };
const sections = ['tools', 'files'] as const;
const operations = ['reads', 'edits', 'writes'] as const;
const previewSize = 6;

export function SessionActivity({ id, cwd, children }: { id: string; cwd?: string; children: ReactNode }) {
  const { t, locale } = useI18n();
  const [supported, setSupported] = useState(false);
  const [result, setResult] = useState<Result>('loading');
  const request = useRef<AbortController | null>(null);
  const tools = useRef<HTMLElement>(null);
  const files = useRef<HTMLElement>(null);
  const backend = getSelectedBackendId();

  const load = useCallback(async () => {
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
  }, [backend, id]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    sessionScope.hasAnalytics().then(ok => {
      if (!active || !ok) return;
      setSupported(true);
      void load();
    }).catch(() => {});
    return () => {
      active = false;
      request.current?.abort();
      request.current = null;
    };
  }, [id, load]);

  useEffect(() => {
    // On the first jump the card may be too short to scroll to until its rows arrive.
    if (result === 'loading') return;
    for (const card of [tools.current, files.current]) {
      if (card && card === document.activeElement) card.scrollIntoView({ block: 'start' });
    }
  }, [result]);

  if (!supported) return children;
  const data = result !== 'loading' && !('error' in result) ? result : null;
  const stamp = data && new Date(data.snapshotAt);
  function jump(card: HTMLElement | null) {
    if (!card) return;
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'start' });
  }
  return <>
    <nav className="activity-nav" aria-label={t('session.context')}>
      <button type="button" onClick={e => e.currentTarget.closest('.context-workspace')?.scrollTo(0, 0)}>{t('activity.overview')}</button>
      {sections.map(key => <button key={key} type="button" onClick={() => jump(key === 'tools' ? tools.current : files.current)}>
        {t(`activity.jump.${key}`)}
      </button>)}
      {stamp && <time dateTime={data.snapshotAt} title={stamp.toLocaleString(locale)}>{t('activity.snapshot')} {stamp.toLocaleTimeString(locale)}</time>}
      <button type="button" className="sd-end" disabled={result === 'loading'} onClick={load}>
        {t(result !== 'loading' && 'error' in result ? 'activity.retry' : 'sidebar.refresh')}
      </button>
    </nav>
    {children}
    <div className="session-dash activity-panel">
      {sections.map(key => <section key={key} className="sd-card" tabIndex={-1} data-activity={key} ref={key === 'tools' ? tools : files}>
        <h3 className="sd-heading">{t(`activity.${key}`)}{data && <small className="sd-end">{key === 'tools'
          ? `${t('activity.calls')} ${data.tools.total.toLocaleString(locale)}`
          : `${t('activity.unique')} ${data.files.uniqueFiles.toLocaleString(locale)}`}</small>}</h3>
        {result === 'loading' && <div role="status">{t('sidebar.loading')}</div>}
        {result !== 'loading' && 'error' in result && <div role="alert">{t(`activity.${result.error}`)}</div>}
        {data && <>
          {!data.complete && <div role="status" className="activity-partial">{t(`activity.${data.incompleteReason}`, { count: data.diagnostics.skippedEntries })}</div>}
          {key === 'tools' ? <ToolList data={data} /> : <FileList files={data.files} cwd={cwd} />}
        </>}
      </section>)}
      <small>{t('activity.scope')}</small>
    </div>
  </>;
}

function rate(row: Pick<ToolActivityCounts, 'success' | 'errorResults'>) {
  const confirmed = row.success + row.errorResults;
  return confirmed ? row.success / confirmed : -1;
}

function ToolList({ data }: { data: SessionActivityAnalytics }) {
  const { t, locale } = useI18n();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('calls');
  const [all, setAll] = useState(false);
  const u = data.tools;
  const n = (v: number) => v.toLocaleString(locale);
  const needle = query.trim().toLowerCase();
  const rows = u.byName.filter(row => (row.name ?? t('activity.unknown')).toLowerCase().includes(needle));
  if (sort === 'errors') rows.sort((a, b) => b.errorResults - a.errorResults);
  if (sort === 'rate') rows.sort((a, b) => rate(b) - rate(a));
  const max = Math.max(0, ...u.byName.map(row => row.calls));
  const percent = (v: number) => v < 0 ? '—' : `${(100 * v).toFixed(1)}%`;
  return <>
    <div className="sd-line sd-foot">
      <span className="act-ok">{t('activity.success')} {n(u.success)}</span>
      <span className="act-error">{t('activity.errors')} {n(u.errorResults)}</span>
      <span>{t('activity.unresolved')} {n(u.unresolved)}</span>
      {u.pending !== undefined && <span>{t('activity.pending')} {n(u.pending)}</span>}
      {data.complete && <b className="sd-end">{t('activity.rate')} {percent(rate(u))}</b>}
    </div>
    {u.byNameTruncated && <p>{t('activity.moreCalls', { count: u.otherCalls! })} · {t('activity.loadedOnly')}</p>}
    <div className="act-controls">
      <input type="search" aria-label={t('activity.searchTool')} placeholder={t('activity.searchTool')} value={query} onChange={e => setQuery(e.target.value)} />
      <select aria-label={t('activity.sort')} value={sort} onChange={e => setSort(e.target.value)}>
        <option value="calls">{t('activity.calls')}</option><option value="errors">{t('activity.errors')}</option>
        {data.complete && <option value="rate">{t('activity.rate')}</option>}
      </select>
    </div>
    {rows.length ? <table>
      <thead><tr>{['tool','calls','success','errors','unresolved'].map(k => <th key={k}>{t(`activity.${k}`)}</th>)}</tr></thead>
      <tbody>{rows.slice(0, all ? rows.length : previewSize).map(row => {
        const color = ['blue','teal','purple','orange','green'][u.byName.indexOf(row) % 5];
        return <tr key={JSON.stringify(row.name)}>
          <th scope="row" data-tone={color}><bdi>{row.name ?? t('activity.unknown')}</bdi>
            {data.complete && max > 0 && <div className="sd-track" aria-hidden="true"><i style={{ width: `${100 * row.calls / max}%` }} /></div>}
          </th>
          <td>{n(row.calls)}{data.complete && u.total > 0 && <small>{percent(row.calls / u.total)}</small>}</td>
          <td className="act-ok">{n(row.success)}{sort === 'rate' && <small>{percent(rate(row))}</small>}</td>
          <td className="act-error">{n(row.errorResults)}</td><td>{n(row.unresolved)}</td>
        </tr>;
      })}</tbody>
    </table> : <p>{t(needle || u.byNameTruncated ? 'activity.noMatch' : 'activity.empty')}</p>}
    {rows.length > previewSize && <button className="act-more" type="button" onClick={() => setAll(!all)}>{t(all ? 'i18n.collapse' : 'i18n.expand')} ({rows.length})</button>}
    <small>{t('activity.toolNote')}</small>
  </>;
}

function FileList({ files, cwd }: { files: SessionActivityAnalytics['files']; cwd?: string }) {
  const { t, locale } = useI18n();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('active');
  const [filter, setFilter] = useState<'all' | typeof operations[number]>('all');
  const [all, setAll] = useState(false);
  const needle = query.trim().toLowerCase();
  const rows = files.byPath.filter(row => (filter === 'all' || row[filter].attempts > 0)
    && (!needle || `${row.workspaceId} ${row.path}`.toLowerCase().includes(needle)));
  if (sort === 'name') rows.sort((a, b) => getFileName(a.path).localeCompare(getFileName(b.path), locale));
  const op = operations.find(k => k === sort);
  if (op) rows.sort((a, b) => b[op].attempts - a[op].attempts);
  const n = (v: number) => v.toLocaleString(locale);
  return <>
    <div className="sd-line sd-foot">
      {(['all', ...operations] as const).map(k => <button type="button" key={k} data-filter={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>
        {t(`activity.${k}`)} {n(k === 'all' ? files.reads.attempts + files.edits.attempts + files.writes.attempts : files[k].attempts)}
      </button>)}
    </div>
    <div className="act-controls">
      <input type="search" aria-label={t('activity.searchFile')} placeholder={t('activity.searchFile')} value={query} onChange={e => setQuery(e.target.value)} />
      <select aria-label={t('activity.sort')} value={sort} onChange={e => setSort(e.target.value)}>
        {['active', ...operations, 'name'].map(k => <option key={k} value={k}>{t(`activity.${k}`)}</option>)}
      </select>
    </div>
    {files.byPathTruncated && <p>{n(files.byPath.length)} / {n(files.uniqueFiles)} · {t('activity.loadedOnly')}</p>}
    {rows.length ? <>
      <small>{t('activity.fileNote')}</small>
      <div className="act-file-row muted"><span>{t('activity.path')}</span>{operations.map(k => <span key={k}>{t(`activity.${k}`)}</span>)}</div>
      {rows.slice(0, all ? rows.length : previewSize).map(row => <FileRow key={JSON.stringify([row.workspaceId, row.path])} row={row} cwd={cwd} />)}
    </> : <p>{t(needle || filter !== 'all' || files.byPathTruncated ? 'activity.noMatch' : 'activity.empty')}</p>}
    {rows.length > previewSize && <button className="act-more" type="button" onClick={() => setAll(!all)}>{t(all ? 'i18n.collapse' : 'i18n.expand')} ({rows.length})</button>}
    <small>{t('activity.successFiles')} {n(files.uniqueSuccessfulFiles)} · {t('activity.unattributed')} {n(files.unattributedOperations)}</small>
  </>;
}

function FileRow({ row, cwd }: { row: FileActivityByPath; cwd?: string }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const path = normalizeFilePathSlashes(getRelativeFilePath(row.path, row.workspaceKind === 'local' ? cwd : undefined));
  const name = getFileName(path);
  const columns = ['attempts','success','errors','unresolved'] as const;
  return <details className="activity-file" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary title={row.path}>
      <span className="act-file-row">
        <span className="act-path">{getFileIcon(name)}<small>{row.workspaceId}</small>
          <bdi dir="ltr"><span>{path.slice(0, path.length - name.length)}</span><b>{name}</b></bdi>
        </span>
        {operations.map((key, i) => <span key={key} data-tone={['blue', 'green', 'purple'][i]}>
          {row[key].attempts ? `${row[key].success.toLocaleString(locale)}/${row[key].attempts.toLocaleString(locale)}` : '—'}
        </span>)}
      </span>
    </summary>
    {open && <div className="act-detail">
      <div><bdi>{row.path}</bdi> <CopyValue label={t('activity.path')} value={row.path} /></div>
      <table><thead><tr><th>{t('activity.operation')}</th>{columns.map(k => <th key={k}>{t(`activity.${k}`)}</th>)}</tr></thead>
        <tbody>{operations.map(k => <tr key={k}><th scope="row">{t(`activity.${k}`)}</th>
          {columns.map(col => <td key={col}>{row[k][col].toLocaleString(locale)}</td>)}</tr>)}</tbody>
      </table>
    </div>}
  </details>;
}
