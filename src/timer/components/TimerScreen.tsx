import { Fragment, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  ClipboardList,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  formatSeconds,
  isSessionAllResolved,
} from '../constants';
import type { ParticipantSession } from '../types';
import { ConfirmModal } from './ConfirmModal';

interface TimerScreenProps {
  session: ParticipantSession;
  onSelectTask: (index: number) => void;
  onStartTask: (index: number, wallStartMs: number) => void;
  onCompleteTask: (index: number, durationSeconds: number) => void;
  onAbortTask: (index: number) => void;
  onResetTask: (index: number) => void;
  onGoSummary: () => void;
}

export function TimerScreen({
  session,
  onSelectTask,
  onStartTask,
  onCompleteTask,
  onAbortTask,
  onResetTask,
  onGoSummary,
}: TimerScreenProps) {
  const currentIndex = session.currentTaskIndex;
  const currentTask = session.tasks[currentIndex];
  const allResolved = isSessionAllResolved(session.tasks);

  // High-precision performance.now() anchor for active task timing
  const perfStartRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const [displaySeconds, setDisplaySeconds] = useState<number>(() => {
    if (currentTask.status === 'completed' && typeof currentTask.durationSeconds === 'number') {
      return currentTask.durationSeconds;
    }
    if (currentTask.status === 'running' && currentTask.runningWallStartMs) {
      return Math.max(0, (Date.now() - currentTask.runningWallStartMs) / 1000);
    }
    return 0;
  });

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [abortConfirmOpen, setAbortConfirmOpen] = useState(false);

  // Sync display & animation loop strictly with currentTask state
  useEffect(() => {
    const cancelLoop = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };

    cancelLoop();

    if (currentTask.status === 'running') {
      // Anchor performance.now() strictly to this task; recover seamlessly after accidental reload
      if (perfStartRef.current === null) {
        const recoveredElapsedMs = currentTask.runningWallStartMs
          ? Math.max(0, Date.now() - currentTask.runningWallStartMs)
          : 0;
        perfStartRef.current = performance.now() - recoveredElapsedMs;
      }

      const tick = (now: number) => {
        if (perfStartRef.current === null) return;
        const elapsed = Math.max(0, (now - perfStartRef.current) / 1000);
        setDisplaySeconds(elapsed);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } else {
      perfStartRef.current = null;
      if (currentTask.status === 'completed' && typeof currentTask.durationSeconds === 'number') {
        setDisplaySeconds(currentTask.durationSeconds);
      } else {
        setDisplaySeconds(0);
      }
    }

    return cancelLoop;
  }, [currentTask.id, currentTask.status, currentTask.durationSeconds, currentTask.runningWallStartMs]);

  const resolvedCount = session.tasks.filter(
    (t) => t.status === 'completed' || t.status === 'aborted'
  ).length;
  const completedCount = session.tasks.filter((t) => t.status === 'completed').length;
  const progressPercent = (resolvedCount / session.tasks.length) * 100;

  // Enforce sequential order: researcher can view/select resolved tasks or the first unresolved task only
  const firstUnresolvedIdx = session.tasks.findIndex(
    (t) => t.status === 'pending' || t.status === 'running'
  );
  const canSelectTask = (idx: number) => {
    const t = session.tasks[idx];
    if (t.status === 'completed' || t.status === 'aborted') return true;
    return idx === firstUnresolvedIdx;
  };

  const handleStartClick = () => {
    if (currentTask.status !== 'pending') return;
    if (firstUnresolvedIdx !== currentIndex) return;
    perfStartRef.current = performance.now();
    setDisplaySeconds(0);
    onStartTask(currentIndex, Date.now());
  };

  const handleCompleteClick = () => {
    if (currentTask.status !== 'running') return;
    const nowPerf = performance.now();
    const elapsedSec =
      perfStartRef.current !== null
        ? Math.max(0, (nowPerf - perfStartRef.current) / 1000)
        : displaySeconds;
    const rounded = Number(elapsedSec.toFixed(2));
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    perfStartRef.current = null;
    setDisplaySeconds(rounded);
    onCompleteTask(currentIndex, rounded);
  };

  const handleConfirmReset = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    perfStartRef.current = null;
    setDisplaySeconds(0);
    setResetConfirmOpen(false);
    onResetTask(currentIndex);
  };

  const handleConfirmAbort = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    perfStartRef.current = null;
    setDisplaySeconds(0);
    setAbortConfirmOpen(false);
    onAbortTask(currentIndex);
  };

  const isRunning = currentTask.status === 'running';
  const isCompleted = currentTask.status === 'completed';
  const isAborted = currentTask.status === 'aborted';
  const isPending = currentTask.status === 'pending';

  return (
    <div className="fade-in-calm mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      {/* Task Sequence Progress Bar */}
      <section
        aria-label="任務進度"
        className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--ink-primary)]">
            六項任務測試進度
          </span>
          <span className="font-mono text-[var(--ink-muted)] tabular-nums">
            已完成 {completedCount} / {session.tasks.length}（已處理 {resolvedCount} / {session.tasks.length}）
          </span>
        </div>

        {/* Continuous linear progress bar */}
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
          <div
            className="h-full rounded-full bg-[var(--navy)] transition-all duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Task 01 → Task 02 → ... → Task 06 */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 sm:gap-2">
          {session.tasks.map((task, idx) => {
            const active = idx === currentIndex;
            const selectable = canSelectTask(idx) && !isRunning;
            return (
              <Fragment key={task.id}>
                <button
                  type="button"
                  disabled={!selectable && !active}
                  onClick={() => {
                    if (selectable && !active) onSelectTask(idx);
                  }}
                  title={task.name}
                  className={`flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[8px] border px-2.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--navy)] bg-[var(--navy)] text-white'
                      : task.status === 'completed'
                        ? 'border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-fg)] hover:border-green-400'
                        : task.status === 'aborted'
                          ? 'border-[var(--err-border)] bg-[var(--err-bg)] text-[var(--err-fg)] hover:border-red-300'
                          : selectable
                            ? 'border-[var(--border-strong)] bg-white text-[var(--ink-primary)] hover:border-[var(--navy)]'
                            : 'cursor-not-allowed border-[var(--border-line)] bg-[var(--bg-subtle)] text-slate-400'
                  }`}
                >
                  {task.status === 'completed' && (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  {task.status === 'aborted' && (
                    <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="font-mono tabular-nums">{task.code}</span>
                </button>
                {idx < session.tasks.length - 1 && (
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-slate-300"
                    aria-hidden="true"
                  />
                )}
              </Fragment>
            );
          })}
        </div>
      </section>

      {/* Dominant Central Stopwatch Stage */}
      <section
        aria-label="任務計時區域"
        className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-6 py-10 text-center sm:px-10 sm:py-14"
      >
        <div className="flex flex-col items-center">
          <div className="font-mono text-sm font-semibold tracking-wider text-[var(--navy)] tabular-nums">
            {currentTask.code}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl [text-wrap:balance]">
            {currentTask.name}
          </h1>

          {/* Explicit text + icon status line (unboxed, clean) */}
          <div className="mt-3 flex items-center justify-center gap-1.5 text-sm font-medium">
            {isPending && <span className="text-[var(--ink-muted)]">尚未開始計時</span>}
            {isRunning && <span className="text-[var(--navy)]">計時進行中</span>}
            {isCompleted && (
              <>
                <CheckCircle2 className="h-4 w-4 text-[var(--ok-fg)]" aria-hidden="true" />
                <span className="text-[var(--ok-fg)]">任務已完成並紀錄</span>
              </>
            )}
            {isAborted && (
              <>
                <XCircle className="h-4 w-4 text-[var(--err-fg)]" aria-hidden="true" />
                <span className="text-[var(--err-fg)]">此項任務已中止</span>
              </>
            )}
          </div>

          {/* Focal Giant Timer Display */}
          <div
            aria-live="off"
            className="my-8 flex w-full max-w-xl flex-col items-center justify-center rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-subtle)] px-6 py-8 sm:my-10 sm:py-10"
          >
            {isAborted ? (
              <div className="font-mono text-5xl font-semibold tracking-tight text-[var(--err-fg)] sm:text-7xl">
                中止
              </div>
            ) : (
              <div className="flex items-baseline justify-center gap-2 sm:gap-3">
                <span
                  className={`font-mono text-6xl font-bold tracking-tight tabular-nums sm:text-8xl ${
                    isRunning
                      ? 'text-[var(--navy)]'
                      : isCompleted
                        ? 'text-[var(--ok-fg)]'
                        : 'text-[var(--ink-primary)]'
                  }`}
                >
                  {formatSeconds(displaySeconds)}
                </span>
                <span className="text-lg font-medium text-[var(--ink-muted)] sm:text-2xl">
                  秒
                </span>
              </div>
            )}

            {/* Start / End Wall-Clock Timestamps */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-[var(--ink-muted)]">
              <span>
                開始時間：
                <span className="font-mono text-[var(--ink-secondary)] tabular-nums">
                  {currentTask.startedAt || '—'}
                </span>
              </span>
              <span aria-hidden="true" className="hidden text-slate-300 sm:inline">
                |
              </span>
              <span>
                結束時間：
                <span className="font-mono text-[var(--ink-secondary)] tabular-nums">
                  {currentTask.endedAt || '—'}
                </span>
              </span>
            </div>
          </div>

          {/* Primary Controls */}
          <div className="flex w-full max-w-2xl flex-col items-stretch justify-center gap-3 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              disabled={!isPending}
              onClick={handleStartClick}
              className="flex min-h-[52px] flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[8px] bg-[var(--navy)] px-6 text-base font-semibold text-white transition-colors hover:bg-[var(--navy-hover)] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>開始計時</span>
            </button>

            <button
              type="button"
              disabled={!isRunning}
              onClick={handleCompleteClick}
              className="flex min-h-[52px] flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[8px] bg-[#15803D] px-6 text-base font-semibold text-white transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
            >
              <Check className="h-5 w-5" aria-hidden="true" />
              <span>完成任務</span>
            </button>
          </div>

          {/* Secondary Controls */}
          <div className="mt-4 flex w-full max-w-2xl flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isPending}
              onClick={() => setResetConfirmOpen(true)}
              className="flex min-h-[44px] min-w-[140px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--border-strong)] bg-white px-5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--navy)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:border-[var(--border-line)] disabled:text-slate-300"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>重新計時</span>
            </button>

            <button
              type="button"
              disabled={isCompleted || isAborted}
              onClick={() => setAbortConfirmOpen(true)}
              className="flex min-h-[44px] min-w-[140px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--err-border)] bg-white px-5 text-sm font-medium text-[var(--err-fg)] transition-colors hover:bg-[var(--err-bg)] disabled:cursor-not-allowed disabled:border-[var(--border-line)] disabled:text-slate-300"
            >
              <Ban className="h-4 w-4" aria-hidden="true" />
              <span>任務中止</span>
            </button>

            {(allResolved || resolvedCount > 0) && !isRunning && (
              <button
                type="button"
                onClick={onGoSummary}
                className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--navy-border)] bg-[var(--navy-soft)] px-5 text-sm font-semibold text-[var(--navy)] transition-colors hover:bg-blue-100"
              >
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
                <span>{allResolved ? '查看實驗結果總覽' : '檢視目前紀錄'}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Compact Recorded Summary Strip */}
      <section className="overflow-x-auto rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)]">
        <table className="w-full min-w-[540px] text-left text-xs">
          <thead className="border-b border-[var(--border-line)] bg-[var(--bg-subtle)] font-semibold text-[var(--ink-muted)]">
            <tr>
              <th className="px-4 py-2.5">任務編號</th>
              <th className="px-4 py-2.5">任務名稱</th>
              <th className="px-4 py-2.5 text-right">操作時間（秒）</th>
              <th className="px-4 py-2.5">狀態</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-line)]">
            {session.tasks.map((t, idx) => (
              <tr
                key={t.id}
                className={idx === currentIndex ? 'bg-[var(--navy-soft)]/55' : ''}
              >
                <td className="font-mono px-4 py-2.5 font-semibold text-[var(--ink-primary)] tabular-nums">
                  {t.code}
                </td>
                <td className="px-4 py-2.5 text-[var(--ink-secondary)]">{t.name}</td>
                <td className="font-mono px-4 py-2.5 text-right text-[var(--ink-primary)] tabular-nums">
                  {t.status === 'completed' && typeof t.durationSeconds === 'number'
                    ? `${formatSeconds(t.durationSeconds)}`
                    : '—'}
                </td>
                <td className="px-4 py-2.5 font-medium">
                  {t.status === 'completed' && (
                    <span className="text-[var(--ok-fg)]">完成</span>
                  )}
                  {t.status === 'aborted' && (
                    <span className="text-[var(--err-fg)]">中止</span>
                  )}
                  {t.status === 'running' && (
                    <span className="text-[var(--navy)]">計時中</span>
                  )}
                  {t.status === 'pending' && (
                    <span className="text-[var(--ink-muted)]">未開始</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Confirm Reset Modal */}
      <ConfirmModal
        open={resetConfirmOpen}
        title={`確定重新計時 ${currentTask.code}？`}
        tone="danger"
        description={
          <p>
            重新計時將清除「<strong className="text-[var(--ink-primary)]">{currentTask.name}</strong>」目前的計時秒數與開始／結束時間，回到 0.00 秒等待重新開始。
          </p>
        }
        confirmLabel="確認重新計時"
        onConfirm={handleConfirmReset}
        onCancel={() => setResetConfirmOpen(false)}
      />

      {/* Confirm Abort Modal */}
      <ConfirmModal
        open={abortConfirmOpen}
        title={`確定中止 ${currentTask.code}？`}
        tone="danger"
        description={
          <p>
            「<strong className="text-[var(--ink-primary)]">{currentTask.name}</strong>」將被標記為「中止」，不會列入完成任務與平均操作時間計算，也不會填入虛構秒數。
          </p>
        }
        confirmLabel="確認任務中止"
        onConfirm={handleConfirmAbort}
        onCancel={() => setAbortConfirmOpen(false)}
      />
    </div>
  );
}
