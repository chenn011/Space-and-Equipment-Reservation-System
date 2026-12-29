export type TaskStatus = 'pending' | 'running' | 'completed' | 'aborted';

export type ScreenView = 'setup' | 'timer' | 'summary';

export interface TaskDefinition {
  id: string;
  code: string;
  name: string;
}

export interface TaskRecord {
  id: string;
  code: string;
  name: string;
  status: TaskStatus;
  /** Official completed elapsed duration in seconds (2 decimal precision). null when pending/running/aborted. */
  durationSeconds: number | null;
  /** Wall-clock local timestamp string when timing started (YYYY-MM-DD HH:mm:ss). */
  startedAt: string | null;
  /** Wall-clock local timestamp string when task completed or aborted (YYYY-MM-DD HH:mm:ss). */
  endedAt: string | null;
  /** Saved Date.now() timestamp when timer began, used strictly for recovery if the browser reloads mid-task. */
  runningWallStartMs: number | null;
}

export interface ParticipantSession {
  participantId: string;
  experimentDate: string; // YYYY-MM-DD
  notes: string;
  experimentStartedAt: string | null; // YYYY-MM-DD HH:mm:ss
  experimentEndedAt: string | null; // YYYY-MM-DD HH:mm:ss
  tasks: TaskRecord[];
  currentTaskIndex: number; // 0..5
  exportedAt: string | null; // YYYY-MM-DD HH:mm:ss
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SessionStats {
  completedCount: number;
  abortedCount: number;
  pendingCount: number;
  incompleteCount: number;
  totalSeconds: number | null;
  averageSeconds: number | null;
}
