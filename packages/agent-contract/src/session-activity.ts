export type SessionActivitySource = "runtime" | "session_file";
export type SessionActivityIncompleteReason = "malformed_entries" | "incomplete_tail";

export interface ToolActivityCounts {
  calls: number;
  success: number;
  errorResults: number;
  unresolved: number;
}

export interface ToolActivityByName extends ToolActivityCounts {
  name: string | null;
}

export interface SessionToolActivity {
  total: number;
  success: number;
  errorResults: number;
  unresolved: number;
  /** Runtime only, a subset of unresolved. */
  pending?: number;
  byName: ToolActivityByName[];
  byNameTruncated: boolean;
  otherCalls?: number;
}

export interface FileOperationCounts {
  attempts: number;
  success: number;
  errors: number;
  unresolved: number;
}

export interface FileActivityByPath {
  workspaceKind: "local" | "ssh";
  /** Opaque within this snapshot only. Neither this nor path grants access. */
  workspaceId: string;
  path: string;
  reads: FileOperationCounts;
  edits: FileOperationCounts;
  writes: FileOperationCounts;
}

export interface SessionFileActivity {
  uniqueFiles: number;
  uniqueSuccessfulFiles: number;
  reads: FileOperationCounts;
  edits: FileOperationCounts;
  writes: FileOperationCounts;
  byPath: FileActivityByPath[];
  byPathTruncated: boolean;
  unattributedOperations: number;
}

export interface SessionActivityDiagnostics {
  malformedCalls: number;
  duplicateResults: number;
  orphanResults: number;
  ambiguousCalls: number;
  skippedEntries: number;
}

export interface SessionActivityAnalytics {
  sessionId: string;
  scope: "session_file_all_entries";
  source: SessionActivitySource;
  snapshotAt: string;
  /** Input coverage, independent of ranking truncation. */
  complete: boolean;
  incompleteReason?: SessionActivityIncompleteReason;
  tools: SessionToolActivity;
  files: SessionFileActivity;
  diagnostics: SessionActivityDiagnostics;
}
