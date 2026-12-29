import { useMemo } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  buildExportFilename,
  buildTxtReport,
  computeSessionStats,
  formatSeconds,
  getTaskStatusLabel,
} from '../constants';
import type { ParticipantSession } from '../types';

interface SummaryScreenProps {
  session: ParticipantSession;
  onExportTxt: () => void;
  onBackToTimer: () => void;
  onRequestNewParticipant: () => void;
}

export function SummaryScreen({
  session,
  onExportTxt,
  onBackToTimer,
  onRequestNewParticipant,
}: SummaryScreenProps) {
  const stats = useMemo(() => computeSessionStats(session.tasks), [session.tasks]);
  const previewText = useMemo(() => buildTxtReport(session), [session]);
  const filename = useMemo(() => buildExportFilename(session), [session]);

  return (
    <div className="fade-in-calm mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:py-10">
      {/* Header & Primary Export Action */}
      <div className="flex flex-col gap-4 border-b border-[var(--border-line)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            實驗結果總覽 · <span className="font-mono">{session.participantId}</span> ·{' '}
            <span className="font-mono tabular-nums">{session.experimentDate}</span>
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
            六項任務計時結果
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            實驗時間：
            <span className="font-mono tabular-nums">
              {session.experimentStartedAt || '無紀錄'}
            </span>{' '}
            至{' '}
            <span className="font-mono tabular-nums">
              {session.experimentEndedAt || '尚未結束'}
            </span>
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <button
            type="button"
            onClick={onExportTxt}
            className="flex min-h-[50px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[8px] bg-[var(--navy)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--navy-hover)]"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>匯出 TXT 實驗紀錄</span>
          </button>
          <span className="font-mono text-xs text-[var(--ink-muted)]">
            {session.exportedAt ? (
              <span className="font-sans font-medium text-[var(--ok-fg)]">
                已匯出（{session.exportedAt}）
              </span>
            ) : (
              filename
            )}
          </span>
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <section
        aria-label="實驗統計摘要"
        className="grid grid-cols-2 divide-y divide-[var(--border-line)] overflow-hidden rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)] sm:grid-cols-4 sm:divide-x sm:divide-y-0"
      >
        <div className="p-5">
          <div className="text-xs font-medium text-[var(--ink-muted)]">六項任務總操作時間</div>
          <div className="font-mono mt-2 text-2xl font-bold text-[var(--ink-primary)] tabular-nums sm:text-3xl">
            {stats.totalSeconds !== null ? formatSeconds(stats.totalSeconds) : '—'}
            {stats.totalSeconds !== null && (
              <span className="ml-1 font-sans text-sm font-medium text-[var(--ink-muted)]">秒</span>
            )}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[var(--ink-muted)]">平均操作時間</div>
          <div className="font-mono mt-2 text-2xl font-bold text-[var(--navy)] tabular-nums sm:text-3xl">
            {stats.averageSeconds !== null ? formatSeconds(stats.averageSeconds) : '—'}
            {stats.averageSeconds !== null && (
              <span className="ml-1 font-sans text-sm font-medium text-[var(--ink-muted)]">秒</span>
            )}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[var(--ink-muted)]">已完成任務數量</div>
          <div className="font-mono mt-2 text-2xl font-bold text-[var(--ok-fg)] tabular-nums sm:text-3xl">
            {stats.completedCount}
            <span className="ml-1 text-base font-medium text-[var(--ink-muted)]">
              / {session.tasks.length}
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[var(--ink-muted)]">未完成任務數量</div>
          <div
            className={`font-mono mt-2 text-2xl font-bold tabular-nums sm:text-3xl ${
              stats.incompleteCount > 0 ? 'text-[var(--err-fg)]' : 'text-[var(--ink-primary)]'
            }`}
          >
            {stats.incompleteCount}
            <span className="ml-1 text-base font-medium text-[var(--ink-muted)]">
              / {session.tasks.length}
            </span>
          </div>
        </div>
      </section>

      {/* Results Table */}
      <section className="overflow-x-auto rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)]">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-[var(--border-line)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-muted)]">
            <tr>
              <th className="px-5 py-3.5">任務編號</th>
              <th className="px-4 py-3.5">任務名稱</th>
              <th className="px-4 py-3.5 text-right">操作時間（秒）</th>
              <th className="px-4 py-3.5">任務狀態</th>
              <th className="px-5 py-3.5">開始／結束時間</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-line)]">
            {session.tasks.map((task) => (
              <tr key={task.id} className="hover:bg-[var(--bg-subtle)]/60">
                <td className="font-mono px-5 py-4 font-semibold text-[var(--ink-primary)] tabular-nums">
                  {task.code}
                </td>
                <td className="px-4 py-4 font-medium text-[var(--ink-primary)]">
                  {task.name}
                </td>
                <td className="font-mono px-4 py-4 text-right font-semibold text-[var(--ink-primary)] tabular-nums">
                  {task.status === 'completed' && typeof task.durationSeconds === 'number'
                    ? `${formatSeconds(task.durationSeconds)} 秒`
                    : '—'}
                </td>
                <td className="px-4 py-4">
                  {task.status === 'completed' && (
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ok-fg)]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {getTaskStatusLabel(task.status)}
                    </span>
                  )}
                  {task.status === 'aborted' && (
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--err-fg)]">
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {getTaskStatusLabel(task.status)}
                    </span>
                  )}
                  {(task.status === 'pending' || task.status === 'running') && (
                    <span className="text-sm text-[var(--ink-muted)]">未完成</span>
                  )}
                </td>
                <td className="font-mono px-5 py-4 text-xs text-[var(--ink-muted)] tabular-nums">
                  <div>{task.startedAt || '—'}</div>
                  <div>{task.endedAt || '—'}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {session.notes.trim() && (
        <section className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-5 py-4">
          <h2 className="text-xs font-semibold text-[var(--ink-muted)]">實驗備註</h2>
          <p className="mt-1.5 whitespace-pre-wrap text-sm text-[var(--ink-secondary)]">
            {session.notes}
          </p>
        </section>
      )}

      {/* Navigation Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onBackToTimer}
          className="flex min-h-[44px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--border-strong)] bg-white px-4 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--navy)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>返回任務計時頁面</span>
        </button>

        <button
          type="button"
          onClick={onRequestNewParticipant}
          className="flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-[8px] border border-[var(--navy-border)] bg-[var(--navy-soft)] px-5 text-sm font-semibold text-[var(--navy)] transition-colors hover:bg-blue-100"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>重新開始新受測者</span>
        </button>
      </div>

      {/* Live UTF-8 TXT Preview */}
      <section className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border-line)] bg-[var(--bg-subtle)] px-5 py-3">
          <h2 className="text-xs font-semibold text-[var(--ink-primary)]">
            TXT 匯出內容預覽（UTF-8）
          </h2>
          <span className="font-mono text-xs text-[var(--ink-muted)]">{filename}</span>
        </div>
        <pre className="font-mono overflow-x-auto p-5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {previewText}
        </pre>
      </section>
    </div>
  );
}
