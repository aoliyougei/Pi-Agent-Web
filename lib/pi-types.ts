export interface ContextUsage {
  percent: number | null;
  contextWindow: number;
  tokens: number | null;
}

export interface SessionStatsInfo {
  usageBreakdown?: import('./session-stats').UsageBreakdown;
  breakdownState?: 'pending' | 'stale';
  sessionFile?: string;
  sessionId: string;
  sessionName?: string;
  userMessages: number;
  assistantMessages: number;
  toolCalls: number;
  toolResults: number;
  totalMessages: number;
  tokens: {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
    total: number;
  };
  cost: number;
  costSource?: import("./types").CostSource;
  contextUsage?: ContextUsage;
  totalActiveMs?: number;
}
