import {useCallback, useRef, useState} from 'react';
import type {AgentMessage} from '@/lib/types';
import {sessionFetch} from '@/lib/session-scope';
import {validBreakdown, type SessionFileStats} from '@/lib/session-stats';

// All three readers (detail, /session, usage-only refresh) share one issue order.
export function useUsageSnapshot(messages: AgentMessage[]) {
  const current = useRef(messages);
  current.current = messages;
  const [baseline, setBaseline] = useState<AgentMessage[]>();
  const [snapshot, setSnapshot] = useState<SessionFileStats>();
  const [breakdownState, setState] = useState<'pending' | 'stale'>();
  const clock = useRef({order:0, supported:false, busy:false, dirty:false});
  const reset = useCallback(() => {
    clock.current = {order:0, supported:false, busy:false, dirty:false};
  }, []);
  const begin = useCallback(() => {
    const scope = clock.current;
    const ticket = ++scope.order;
    scope.dirty = false;
    const observed = current.current;
    return (stats?:SessionFileStats, detail = false) => {
      if (scope !== clock.current || ticket !== scope.order) return false;
      scope.supported = !!stats && validBreakdown(stats.usageBreakdown,stats);
      setBaseline(detail ? undefined : observed);
      setSnapshot(stats && !scope.supported ? {...stats, usageBreakdown:undefined} : stats);
      setState(undefined);
      return true;
    };
  }, []);
  const invalidateStats = useCallback((sid:string) => {
    const scope = clock.current;
    if (!scope.supported) return;
    ++scope.order;
    scope.dirty = true;
    setState('pending');
    if (scope.busy) return;
    scope.busy = true;
    queueMicrotask(async () => {
      try {
        while (scope === clock.current && scope.dirty) {
          const apply = begin();
          const order = scope.order;
          try {
            const response = await sessionFetch(`/api/sessions/${encodeURIComponent(sid)}?tail=1&deferThinking=1&deferMedia=1`);
            if (!response.ok) throw new Error('stats');
            const detail = await response.json();
            if (detail.sessionId !== sid || !detail.stats) throw new Error('stats');
            apply(detail.stats);
          } catch {
            if (scope === clock.current && order === scope.order) setState('stale');
          }
        }
      } finally { scope.busy = false; }
    });
  }, [begin]);
  const prepend = useCallback((older:AgentMessage[]) => {
    setBaseline(previous => previous && [...older,...previous]);
  }, []);
  return {snapshot, baseline, prepend, breakdownState, begin, invalidateStats, reset};
}
