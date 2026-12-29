import type {
  ParticipantSession,
  SessionStats,
  TaskDefinition,
  TaskRecord,
} from './types';

export const TASK_DEFINITIONS: TaskDefinition[] = [
  { id: 'task-01', code: 'Task 01', name: '尋找適合的租借空間' },
  { id: 'task-02', code: 'Task 02', name: '查詢空間詳細資訊' },
  { id: 'task-03', code: 'Task 03', name: '查詢可租借時段' },
  { id: 'task-04', code: 'Task 04', name: '提交空間租借申請' },
  { id: 'task-05', code: 'Task 05', name: '查看預約紀錄與審核狀態' },
  { id: 'task-06', code: 'Task 06', name: '取消租借申請' },
];

export function createInitialTasks(): TaskRecord[] {
  return TASK_DEFINITIONS.map((def) => ({
    id: def.id,
    code: def.code,
    name: def.name,
    status: 'pending',
    durationSeconds: null,
    startedAt: null,
    endedAt: null,
    runningWallStartMs: null,
  }));
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatLocalDateTime(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

export function formatSeconds(seconds: number): string {
  return seconds.toFixed(2);
}

export function getTaskStatusLabel(status: TaskRecord['status']): string {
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

export function computeSessionStats(tasks: TaskRecord[]): SessionStats {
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
  const totalSeconds = Number(totalRaw.toFixed(2));
  const averageSeconds = Number((totalRaw / completedCount).toFixed(2));

  return {
    completedCount,
    abortedCount,
    pendingCount,
    incompleteCount,
    totalSeconds,
    averageSeconds,
  };
}

export function isSessionAllResolved(tasks: TaskRecord[]): boolean {
  return tasks.every((t) => t.status === 'completed' || t.status === 'aborted');
}

export function buildExportFilename(session: ParticipantSession): string {
  const safeId = session.participantId
    .trim()
    .replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]/g, '_');
  const compactDate = session.experimentDate.replace(/-/g, '');
  return `${safeId || 'Participant'}_${compactDate}_TaskTiming.txt`;
}

export function buildTxtReport(session: ParticipantSession): string {
  const stats = computeSessionStats(session.tasks);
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
      lines.push(`操作時間：${formatSeconds(task.durationSeconds)} 秒`);
      lines.push('任務狀態：完成');
    } else if (task.status === 'aborted') {
      lines.push('操作時間：無（任務中止）');
      lines.push('任務狀態：中止');
    } else {
      lines.push('操作時間：無（未完成）');
      lines.push('任務狀態：未完成');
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
    `總操作時間：${stats.totalSeconds !== null ? `${formatSeconds(stats.totalSeconds)} 秒` : '無有效完成數據'}`,
    `平均操作時間：${stats.averageSeconds !== null ? `${formatSeconds(stats.averageSeconds)} 秒` : '無有效完成數據'}`,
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

export function triggerTxtDownload(session: ParticipantSession): string {
  const content = buildTxtReport(session);
  // UTF-8 BOM guarantees clean Traditional Chinese rendering in Windows Notepad and text editors
  const blob = new Blob(['\uFEFF', content], {
    type: 'text/plain;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const filename = buildExportFilename(session);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}
