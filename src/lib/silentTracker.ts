/**
 * Silent background interaction timer for usability study sessions.
 * Renders nothing, logs nothing, and never interrupts the user workflow.
 * All measurements are stored strictly on the backend and visible only inside Admin Console.
 */

export type SilentTaskId =
  | 'task-01'
  | 'task-02'
  | 'task-03'
  | 'task-04'
  | 'task-05'
  | 'task-06';

const perfStarts = new Map<SilentTaskId, number>();
const wallStarts = new Map<SilentTaskId, number>();
const completedLocal = new Set<SilentTaskId>();

function sendBeaconEvent(payload: {
  taskId: SilentTaskId;
  action: 'start' | 'complete';
  durationSeconds?: number;
  wallStartMs?: number;
  wallEndMs?: number;
}): void {
  try {
    void fetch('/api/usability/event', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'NTUT-ID-Booking',
      },
      body: JSON.stringify(payload),
    }).catch(() => {
      // swallow silently — never disrupt frontend users
    });
  } catch {
    // swallow silently
  }
}

export function silentResetTracker(): void {
  perfStarts.clear();
  wallStarts.clear();
  completedLocal.clear();
}

export function silentTaskStart(taskId: SilentTaskId): void {
  if (completedLocal.has(taskId) || perfStarts.has(taskId)) return;
  const nowPerf = performance.now();
  const nowWall = Date.now();
  perfStarts.set(taskId, nowPerf);
  wallStarts.set(taskId, nowWall);
  sendBeaconEvent({
    taskId,
    action: 'start',
    wallStartMs: nowWall,
  });
}

export function silentTaskComplete(taskId: SilentTaskId): void {
  if (completedLocal.has(taskId)) return;
  const startPerf = perfStarts.get(taskId);
  if (startPerf === undefined) return;
  const elapsedSec = Math.max(0, (performance.now() - startPerf) / 1000);
  const rounded = Number(elapsedSec.toFixed(2));
  const wallStartMs = wallStarts.get(taskId) ?? Date.now();
  const wallEndMs = Date.now();
  perfStarts.delete(taskId);
  wallStarts.delete(taskId);
  completedLocal.add(taskId);
  sendBeaconEvent({
    taskId,
    action: 'complete',
    durationSeconds: rounded,
    wallStartMs,
    wallEndMs,
  });
}

export function silentTaskIsRunning(taskId: SilentTaskId): boolean {
  return perfStarts.has(taskId) && !completedLocal.has(taskId);
}
