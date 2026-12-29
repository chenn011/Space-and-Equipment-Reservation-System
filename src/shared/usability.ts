import type {
  UsabilitySession,
  UsabilityTaskId,
  UsabilityTaskRecord,
} from '../types/booking.ts';

export interface UsabilityTaskDefinition {
  id: UsabilityTaskId;
  code: string;
  name: string;
}

export const USABILITY_TASK_DEFINITIONS: UsabilityTaskDefinition[] = [
  { id: 'task-01', code: 'Task 01', name: '尋找適合的租借空間' },
  { id: 'task-02', code: 'Task 02', name: '查詢空間詳細資訊' },
  { id: 'task-03', code: 'Task 03', name: '查詢可租借時段' },
  { id: 'task-04', code: 'Task 04', name: '提交空間租借申請' },
  { id: 'task-05', code: 'Task 05', name: '查看預約紀錄與審核狀態' },
  { id: 'task-06', code: 'Task 06', name: '取消租借申請' },
];

export const USABILITY_TASK_ID_SET: Set<string> = new Set(
  USABILITY_TASK_DEFINITIONS.map((d) => d.id)
);

export function createInitialUsabilityTasks(): UsabilityTaskRecord[] {
  return USABILITY_TASK_DEFINITIONS.map((def) => ({
    id: def.id,
    code: def.code,
    name: def.name,
    status: 'pending',
    source: 'none',
    durationSeconds: null,
    startedAt: null,
    endedAt: null,
    runningWallStartMs: null,
  }));
}

export function getTodayWallDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatWallDateTime(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

export function formatUsabilitySeconds(seconds: number): string {
  return seconds.toFixed(2);
}

export interface UsabilityStats {
  completedCount: number;
  abortedCount: number;
  pendingCount: number;
  incompleteCount: number;
  totalSeconds: number | null;
  averageSeconds: number | null;
}

export function computeUsabilityStats(tasks: UsabilityTaskRecord[]): UsabilityStats {
  const completedTasks = tasks.filter(
    (t) => t.status === 'completed' && typeof t.durationSeconds === 'number'
  );
  const abortedCount = tasks.filter((t) => t.status === 'aborted').length;
  const completedCount = completedTasks.length;
  const pendingCount = tasks.length - completedCount - abortedCount;
  const incompleteCount = tasks.length - completedCount;

  if (completedCount === 0) {
    return {
      completedCount: 0,
      abortedCount,
      pendingCount,
      incompleteCount,
      totalSeconds: null,
      averageSeconds: null,
    };
  }

  const totalRaw = completedTasks.reduce(
    (sum, t) => sum + (t.durationSeconds ?? 0),
    0
  );
  return {
    completedCount,
    abortedCount,
    pendingCount,
    incompleteCount,
    totalSeconds: Number(totalRaw.toFixed(2)),
    averageSeconds: Number((totalRaw / completedCount).toFixed(2)),
  };
}

export function getUsabilityStatusLabel(status: UsabilityTaskRecord['status']): string {
  switch (status) {
    case 'completed':
      return '完成';
    case 'aborted':
      return '中止';
    case 'running':
      return '計時中';
    default:
      return '未完成';
  }
}

export function getUsabilitySourceLabel(source: UsabilityTaskRecord['source']): string {
  switch (source) {
    case 'auto':
      return '自動偵測';
    case 'manual':
      return '手動計時';
    default:
      return '—';
  }
}

export function sanitizeParticipantIdForFilename(rawId: string): string {
  const cleaned = rawId.trim().replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]/g, '_');
  return cleaned || 'Participant';
}

export function buildUsabilityExportFilename(session: UsabilitySession): string {
  const safeId = sanitizeParticipantIdForFilename(session.participantId);
  const compactDate = (session.experimentDate || getTodayWallDate()).replace(/-/g, '');
  return `${safeId}_${compactDate}_TaskTiming.txt`;
}

export function buildUsabilityTxtReport(session: UsabilitySession): string {
  const stats = computeUsabilityStats(session.tasks);
  const lines: string[] = [
    '========================================',
    '網站使用性測試計時紀錄',
    'Website Usability Testing Record',
    '========================================',
    '',
    `受測者編號：${session.participantId}`,
    `實驗日期：${session.experimentDate}`,
    `實驗開始時間：${session.experimentStartedAt || '無紀錄'}`,
    `實驗結束時間：${session.experimentEndedAt || '尚未結束'}`,
  ];

  if (session.notes.trim()) {
    lines.push(`實驗備註：${session.notes.trim()}`);
  }

  lines.push(
    '',
    '----------------------------------------',
    '六項任務操作時間紀錄',
    '----------------------------------------',
    ''
  );

  for (const task of session.tasks) {
    lines.push(task.code);
    lines.push(`任務名稱：${task.name}`);

    if (task.status === 'completed' && typeof task.durationSeconds === 'number') {
      lines.push(`操作時間：${formatUsabilitySeconds(task.durationSeconds)} 秒`);
      lines.push('任務狀態：完成');
    } else if (task.status === 'aborted') {
      lines.push('操作時間：無（任務中止）');
      lines.push('任務狀態：中止');
    } else {
      lines.push('操作時間：無（未完成）');
      lines.push('任務狀態：未完成');
    }

    if (task.source === 'auto' || task.source === 'manual') {
      lines.push(`紀錄方式：${getUsabilitySourceLabel(task.source)}`);
    }
    if (task.startedAt) {
      lines.push(`開始時間：${task.startedAt}`);
    }
    if (task.endedAt) {
      lines.push(`結束時間：${task.endedAt}`);
    }
    lines.push('');
  }

  lines.push(
    '----------------------------------------',
    '實驗統計',
    '----------------------------------------',
    '',
    `總操作時間：${stats.totalSeconds !== null ? `${formatUsabilitySeconds(stats.totalSeconds)} 秒` : '無有效完成數據'}`,
    `平均操作時間：${stats.averageSeconds !== null ? `${formatUsabilitySeconds(stats.averageSeconds)} 秒` : '無有效完成數據'}`,
    `完成任務數量：${stats.completedCount} / ${session.tasks.length}`
  );

  if (stats.incompleteCount > 0) {
    lines.push(`未完成任務數量：${stats.incompleteCount} / ${session.tasks.length}`);
  }

  lines.push(
    '',
    '========================================',
    '實驗紀錄結束',
    '========================================'
  );

  return lines.join('\r\n');
}
