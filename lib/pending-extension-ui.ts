import { sendAgentCommand } from './agent-client';
import type { ExtensionUiBlockedKind, ExtensionUiResponsePayload, OrdinaryExtensionUiRequest as Dialog } from '@aoliyougei/pi-agent-contract';
import { sessionFetch } from './session-scope';

export type PendingExtensionUiSummary = { id: string; expiresAt?: number } & (
  { method: 'editor' } | { method: 'select' | 'input' | 'confirm'; blockedKind?: ExtensionUiBlockedKind }
);

export function readPendingSummary(value: unknown): PendingExtensionUiSummary[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new Error('Invalid pending list');
  const ids = new Set<string>();
  return value.map(item => {
    const { id, method, expiresAt, blockedKind } = item ?? {};
    if (typeof id !== 'string' || !id.trim() || ids.has(id) || !['editor','select','confirm','input'].includes(method)
      || (expiresAt !== undefined && !Number.isSafeInteger(expiresAt))) throw new Error('Invalid pending request');
    ids.add(id);
    return { id, method, ...(expiresAt !== undefined ? { expiresAt } : {}),
      ...(method !== 'editor' && ['permission','question','auth'].includes(blockedKind) ? { blockedKind } : {}) };
  });
}

type State = { running?: boolean; state?: { pendingExtensionUi?: unknown } };
async function readState(sid: string, signal: AbortSignal, full = false): Promise<State> {
  const path = `/api/sessions/${encodeURIComponent(sid)}/state`;
  const res = await sessionFetch(full ? `${path}?pendingExtensionUi=full` : path, {signal, cache:'no-store'});
  if (!res.ok) throw new Error('Pending state unavailable');
  return res.json();
}

function validBody(item: Dialog) {
  if (item.type !== 'extension_ui_request' || typeof item.title !== 'string') return false;
  switch (item.method) {
    case 'select': return Array.isArray(item.options) && item.options.every(s => typeof s === 'string');
    case 'confirm': return typeof item.message === 'string';
    case 'input': return item.placeholder === undefined || typeof item.placeholder === 'string';
    case 'editor': return item.prefill === undefined || typeof item.prefill === 'string';
    default: return false;
  }
}

export async function readPendingDialogs(sid: string, signal: AbortSignal): Promise<{running:false} | {running:true; requests:Dialog[]}> {
  const data = await readState(sid,signal,true);
  if (data.running === false) return {running:false};
  const requests = data.state?.pendingExtensionUi;
  if (data.running !== true || !readPendingSummary(requests) || !Array.isArray(requests) || !requests.every(validBody)) {
    throw new Error('Invalid pending bodies');
  }
  return {running:true,requests};
}

export interface DialogView {
  current: Dialog | null; count: number; failed?: boolean; announce?: boolean;
  submitting?: boolean; uncertain?: boolean; revision?: number;
}
type Item = {
  summary: PendingExtensionUiSummary; body?: Dialog; confirmed: boolean; announced?: boolean;
  submitting?: boolean; uncertain?: boolean; revision?: number;
};

function validResponse(request: Dialog, response: ExtensionUiResponsePayload) {
  if (Object.keys(response).length !== 1) return false;
  if ('cancelled' in response) return response.cancelled === true;
  if (request.method === 'confirm') return 'confirmed' in response && typeof response.confirmed === 'boolean';
  return 'value' in response && typeof response.value === 'string'
    && (request.method !== 'select' || request.options.includes(response.value));
}

// Session-local. A newer read or observation supersedes both phases of a pending read.
export class PendingDialogs {
  private requests = new Map<string, Item>();
  private ended = new Set<string>();
  private timer?: ReturnType<typeof setTimeout>;
  private reader?: AbortController;
  private restoring?: { sid: string; connected: boolean };
  private scheduled = false;
  private recovering = false;
  private active?: string;
  private announce = false;
  private failed = false;
  private order = 0;
  constructor(private publish: (view: DialogView) => void) {}

  connect(sid: string, resumed: boolean, generation: number) {
    // Even the first connection can race a passive restore or replay a stale body.
    this.recovering = true;
    if (resumed || generation > 1) this.check(sid);
    else if (this.restoring?.sid === sid) this.restoring.connected = true;
    else this.reconcile(sid);
  }

  reconcile(sid: string) {
    if (this.requests.size || this.reader || this.failed) this.check(sid);
  }

  observe(request: Dialog, sid?: string | null) {
    if (this.ended.has(request.id) || !validBody(request)) return;
    let summary;
    try { summary = readPendingSummary([request])![0]; } catch { return; }
    const prior = this.requests.get(request.id);
    if (prior?.body || (prior && prior.summary.method !== request.method)) return;
    const verify = this.recovering && !!sid;
    this.requests.set(request.id, {summary:prior?.summary ?? summary, body:request, confirmed:!verify});
    if (verify) this.check(sid);
    else if (this.reader && sid) this.check(sid);
    this.refresh();
  }

  check(sid: string) {
    if (this.scheduled) return;
    this.scheduled = true;
    const ticket = ++this.order;
    queueMicrotask(async () => {
      if (ticket !== this.order) return;
      const apply = this.begin(sid);
      const data = await readState(sid,this.reader!.signal).catch(() => undefined);
      await apply(data);
    });
  }

  begin(sid: string) {
    this.scheduled = false;
    const ticket = ++this.order;
    this.reader?.abort();
    this.restoring = undefined;
    const controller = this.reader = new AbortController();
    return async (data?: State) => {
      if (ticket !== this.order) return;
      try {
        if (data?.running !== false && (data?.running !== true || !data.state)) throw new Error('No state');
        const list = data.running ? readPendingSummary(data.state?.pendingExtensionUi) : [];
        this.failed = false;
        if (!list) {
          // Legacy servers have no authoritative projection. Never query full there.
          for (const item of this.requests.values()) {
            item.confirmed = !!item.body && !item.uncertain;
            if (item.uncertain) this.failed = true;
          }
          this.refresh();
          return;
        }
        if (data.running) this.recovering = true;
        const live = new Map(list.map(row => [row.id,row]));
        for (const [id,item] of this.requests) {
          const row = live.get(id);
          if (!row || row.method !== item.summary.method) {
            this.requests.delete(id);
            this.ended.add(id);
          }
        }
        for (const row of list) {
          if (this.ended.has(row.id)) continue;
          const item = this.requests.get(row.id) ?? {summary:row,confirmed:false};
          if (row.expiresAt !== undefined) item.summary.expiresAt = Math.min(row.expiresAt,item.summary.expiresAt ?? Infinity);
          item.confirmed = true;
          this.requests.set(row.id,item);
        }
        this.refresh();
        const missing = [...this.requests.values()].filter(item => !item.body);
        if (!missing.length) return;
        const restore = this.restoring = {sid, connected:false};
        const full = await readPendingDialogs(sid,controller.signal);
        if (ticket !== this.order) return;
        // A full response can be delayed past another client's approval. Keep its
        // bodies private until a subsequent summary confirms the original IDs.
        const bodies = new Map((full.running ? full.requests : []).map(r => [r.id,r]));
        const connected = restore.connected;
        let latest = full.running ? await readState(sid,controller.signal) : full;
        if (ticket !== this.order) return;
        // If the first connection overtook confirmation, renew only the summary.
        if (!connected && restore.connected) {
          latest = await readState(sid,controller.signal);
          if (ticket !== this.order) return;
        }
        const summary = latest.running === false ? [] : latest.running === true
          ? readPendingSummary(latest.state?.pendingExtensionUi) : undefined;
        if (!summary) throw new Error('Pending confirmation unavailable');
        const confirmed = new Map(summary.map(r => [r.id,r]));
        for (const [id,item] of this.requests) {
          const body = bodies.get(id);
          const row = confirmed.get(id);
          if (!row) {
            this.requests.delete(id);
            this.ended.add(id);
          } else if (!body || row.method !== item.summary.method || body.method !== row.method
            || body.expiresAt !== row.expiresAt || row.expiresAt !== item.summary.expiresAt) {
            // A contradictory snapshot is not evidence of completion.
            this.failed = true;
          } else {
            item.body ??= body;
          }
        }
        this.refresh();
      } catch {
        if (ticket !== this.order) return;
        this.failed = true;
        this.refresh();
      } finally {
        if (ticket === this.order) {
          this.reader = undefined;
          this.restoring = undefined;
        }
      }
    };
  }

  async submit(sid: string, request: Dialog, response: ExtensionUiResponsePayload) {
    const item = this.requests.get(request.id);
    if (this.failed || !item?.confirmed || item.body !== request || item.submitting || !validResponse(request,response)) return;
    if ((item.summary.expiresAt ?? Infinity) <= Date.now()) return this.refresh();
    item.submitting = true;
    this.refresh();
    try {
      const result = await sendAgentCommand(sid, {type:'extension_ui_response', id:request.id, ...response});
      if (result === undefined) throw new Error('Unconfirmed response');
      if (this.requests.get(request.id) !== item) return;
      this.ended.add(request.id);
      this.requests.delete(request.id);
    } catch {
      if (this.requests.get(request.id) !== item) return;
      item.submitting = item.confirmed = false;
      item.uncertain = true;
      item.revision = (item.revision ?? 0) + 1;
      this.check(sid);
    }
    this.refresh();
  }

  private refresh() {
    clearTimeout(this.timer);
    const now = Date.now();
    let next = Infinity;
    const ready: Dialog[] = [];
    for (const [id, item] of this.requests) {
      const expiry = item.summary.expiresAt ?? Infinity;
      if (expiry <= now) {
        this.requests.delete(id);
        this.ended.add(id);
      } else {
        next = Math.min(next, expiry);
        if (item.confirmed && item.body) ready.push(item.body);
      }
    }
    if (next < Infinity) this.timer = setTimeout(() => this.refresh(), Math.min(next - now, 2147483647));
    const current = ready.find(request => request.id === this.active) ?? ready[0] ?? null;
    const item = current && this.requests.get(current.id);
    if (current?.id !== this.active) {
      this.active = current?.id;
      this.announce = !!item && !item.announced;
      if (item) item.announced = true;
    }
    this.publish({current, count:ready.length, failed:this.failed, announce:this.announce, submitting:item?.submitting,
      revision:item?.revision, uncertain:item?.uncertain || (!current && [...this.requests.values()].some(r => r.uncertain))});
  }

  reset() {
    ++this.order;
    this.reader?.abort();
    this.reader = undefined;
    this.restoring = undefined;
    this.active = undefined;
    this.announce = false;
    this.scheduled = this.recovering = this.failed = false;
    clearTimeout(this.timer);
    this.requests.clear();
    this.ended.clear();
  }
}
