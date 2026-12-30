import type { FileOperationCounts, SessionActivityAnalytics } from '@aoliyougei/pi-agent-contract';

const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
function operation(op: FileOperationCounts) {
  return op && [op.attempts, op.success, op.errors, op.unresolved].every(count)
    && op.attempts === op.success + op.errors + op.unresolved;
}

/** Do not display a mismatched snapshot or malformed backend data as zero activity. */
export function isSessionActivity(value: unknown, id: string): value is SessionActivityAnalytics {
  const a = value as SessionActivityAnalytics;
  if (!a || a.sessionId !== id || a.scope !== 'session_file_all_entries'
    || (a.source !== 'runtime' && a.source !== 'session_file')
    || typeof a.snapshotAt !== 'string' || !Number.isFinite(Date.parse(a.snapshotAt))
    || typeof a.complete !== 'boolean' || !a.diagnostics) return false;
  if (a.complete ? a.incompleteReason !== undefined : !['malformed_entries', 'incomplete_tail'].includes(a.incompleteReason ?? '')) return false;
  const { tools, files, diagnostics: d } = a;
  if (![d.skippedEntries, d.malformedCalls, d.duplicateResults, d.orphanResults, d.ambiguousCalls].every(count)) return false;
  if (!tools || !Array.isArray(tools.byName) || tools.byName.length > 100 || typeof tools.byNameTruncated !== 'boolean'
    || ![tools.total, tools.success, tools.errorResults, tools.unresolved].every(count)
    || tools.total !== tools.success + tools.errorResults + tools.unresolved
    || (tools.pending !== undefined && (a.source !== 'runtime' || !count(tools.pending) || tools.pending > tools.unresolved))
    || (tools.byNameTruncated ? !count(tools.otherCalls!) : tools.otherCalls !== undefined)) return false;
  let calls = tools.otherCalls ?? 0;
  for (const row of tools.byName) {
    if (!row || (row.name !== null && typeof row.name !== 'string')
      || ![row.calls, row.success, row.errorResults, row.unresolved].every(count)
      || row.calls !== row.success + row.errorResults + row.unresolved) return false;
    calls += row.calls;
  }
  if (calls !== tools.total || !files || !Array.isArray(files.byPath) || files.byPath.length > 100
    || typeof files.byPathTruncated !== 'boolean' || ![files.reads, files.edits, files.writes].every(operation)
    || ![files.uniqueFiles, files.uniqueSuccessfulFiles, files.unattributedOperations].every(count)
    || files.uniqueSuccessfulFiles > files.uniqueFiles || files.byPath.length > files.uniqueFiles
    || files.byPathTruncated !== (files.byPath.length < files.uniqueFiles)) return false;
  return files.byPath.every(row => row && (row.workspaceKind === 'ssh' || row.workspaceKind === 'local')
    && typeof row.workspaceId === 'string' && typeof row.path === 'string' && row.path.length > 0
    && [row.reads, row.edits, row.writes].every(operation));
}

export function activityErrorKey(status: number, code: unknown) {
  if (status === 404) return code === 'session_not_found' ? 'missing' : 'unsupported';
  if (status === 401 || status === 403) return 'denied';
  switch (code) {
    case 'analytics_busy': return 'busy';
    case 'analytics_session_changed': return 'changed';
    case 'session_id_conflict': return 'conflict';
    case 'session_locked': return 'locked';
    case 'analytics_limit_exceeded': return 'limit';
    case 'analytics_unsupported_format': return 'format';
    case 'analytics_timeout': return 'timeout';
    case 'agent_unavailable': return 'offline';
    case 'invalid_request': return 'invalid';
    default: return 'unavailable';
  }
}
