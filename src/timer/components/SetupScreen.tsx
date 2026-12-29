import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Download,
  Play,
  Trash2,
} from 'lucide-react';
import {
  computeSessionStats,
  formatSeconds,
  getTodayDateString,
  TASK_DEFINITIONS,
} from '../constants';
import type { ParticipantSession } from '../types';
import { ConfirmModal } from './ConfirmModal';

interface SetupScreenProps {
  sessions: ParticipantSession[];
  onStartNew: (participantId: string, experimentDate: string, notes: string) => void;
  onResumeSession: (participantId: string) => void;
  onExportSession: (session: ParticipantSession) => void;
  onDeleteSession: (participantId: string) => void;
}

export function SetupScreen({
  sessions,
  onStartNew,
  onResumeSession,
  onExportSession,
  onDeleteSession,
}: SetupScreenProps) {
  const [participantId, setParticipantId] = useState('');
  const [experimentDate, setExperimentDate] = useState(getTodayDateString());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [duplicateSession, setDuplicateSession] = useState<ParticipantSession | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ParticipantSession | null>(null);

  const sortedSessions = [...sessions].sort((a, b) => b.updatedAtMs - a.updatedAtMs);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedId = participantId.trim();
    if (!trimmedId) {
      setError('請輸入受測者編號（例如 P001）。');
      return;
    }
    if (!experimentDate) {
      setError('請選擇實驗日期。');
      return;
    }
    const existing = sessions.find(
      (s) => s.participantId.toLowerCase() === trimmedId.toLowerCase()
    );
    if (existing) {
      setDuplicateSession(existing);
      return;
    }
    setError(null);
    onStartNew(trimmedId, experimentDate, notes.trim());
  };

  return (
    <div className="fade-in-calm mx-auto w-full max-w-5xl space-y-10 px-4 py-10 sm:px-6 lg:py-14">
      {/* Main Form Section */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5">
          <p className="text-xs font-medium tracking-wide text-[var(--ink-muted)]">
            學術研究實驗輔助工具
          </p>
          <h1 className="mt-2 text-2xl font-bold leading-tight tracking-tight text-[var(--ink-primary)] sm:text-3xl [text-wrap:balance]">
            網站使用性測試計時系統
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
            用於測量受測者完成六項指定網站操作任務之實際秒數，支援重新整理自動保存與 UTF-8 文字檔匯出。
          </p>

          <div className="mt-6 border-t border-[var(--border-line)] pt-5">
            <h2 className="text-xs font-semibold text-[var(--ink-muted)]">
              實驗任務順序（共 {TASK_DEFINITIONS.length} 項）
            </h2>
            <ol className="mt-3 space-y-2 text-sm text-[var(--ink-secondary)]">
              {TASK_DEFINITIONS.map((task) => (
                <li key={task.id} className="flex items-baseline gap-3">
                  <span className="font-mono shrink-0 text-xs font-semibold text-[var(--navy)] tabular-nums">
                    {task.code}
                  </span>
                  <span>{task.name}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <section
          aria-label="受測者基本資料"
          className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-6 sm:p-8 lg:col-span-7"
        >
          <h2 className="text-lg font-bold text-[var(--ink-primary)]">
            受測者基本資料
          </h2>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            請填寫受測者編號後開始計時，資料將獨立保存於本機瀏覽器。
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="participant-id"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                受測者編號 <span className="text-[var(--err-fg)]">*</span>
              </label>
              <input
                id="participant-id"
                type="text"
                autoComplete="off"
                value={participantId}
                onChange={(e) => {
                  setParticipantId(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="例如：P001"
                className="font-mono h-12 w-full rounded-[8px] border border-[var(--border-strong)] bg-white px-3.5 text-base text-[var(--ink-primary)] placeholder:font-sans placeholder:text-sm placeholder:text-slate-400 focus:border-[var(--navy)] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15"
              />
            </div>

            <div>
              <label
                htmlFor="experiment-date"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                實驗日期 <span className="text-[var(--err-fg)]">*</span>
              </label>
              <input
                id="experiment-date"
                type="date"
                value={experimentDate}
                onChange={(e) => {
                  setExperimentDate(e.target.value);
                  if (error) setError(null);
                }}
                className="font-mono h-12 w-full rounded-[8px] border border-[var(--border-strong)] bg-white px-3.5 text-sm text-[var(--ink-primary)] focus:border-[var(--navy)] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15 tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="experiment-notes"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                實驗備註 <span className="font-normal text-[var(--ink-muted)]">（選填）</span>
              </label>
              <textarea
                id="experiment-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="可填寫實驗環境、裝置或觀察事項…"
                className="w-full rounded-[8px] border border-[var(--border-strong)] bg-white p-3 text-sm text-[var(--ink-primary)] placeholder:text-slate-400 focus:border-[var(--navy)] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-[8px] border border-[var(--err-border)] bg-[var(--err-bg)] px-3.5 py-2.5 text-sm text-[var(--err-fg)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] bg-[var(--navy)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--navy-hover)]"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>開始實驗</span>
            </button>
          </form>
        </section>
      </div>

      {/* Saved Sessions History (multi-participant isolation) */}
      <section className="border-t border-[var(--border-line)] pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            已保存受測者紀錄
          </h2>
          <span className="text-xs text-[var(--ink-muted)] tabular-nums">
            共 {sortedSessions.length} 位 · 獨立保存於本機瀏覽器
          </span>
        </div>

        {sortedSessions.length === 0 ? (
          <p className="mt-4 rounded-[12px] border border-dashed border-[var(--border-strong)] bg-white/60 px-6 py-8 text-center text-sm text-[var(--ink-muted)]">
            尚無受測者紀錄。輸入受測者編號並點擊「開始實驗」後，系統會自動保存每一筆計時資料。
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)]">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-[var(--border-line)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3">受測者編號</th>
                  <th className="px-4 py-3">實驗日期</th>
                  <th className="px-4 py-3 text-right">完成任務</th>
                  <th className="px-4 py-3 text-right">總操作時間</th>
                  <th className="px-4 py-3">匯出狀態</th>
                  <th className="px-4 py-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-line)]">
                {sortedSessions.map((s) => {
                  const stats = computeSessionStats(s.tasks);
                  return (
                    <tr key={s.participantId} className="hover:bg-[var(--bg-subtle)]/70">
                      <td className="font-mono px-4 py-3 font-semibold text-[var(--ink-primary)]">
                        {s.participantId}
                      </td>
                      <td className="font-mono px-4 py-3 text-[var(--ink-secondary)] tabular-nums">
                        {s.experimentDate}
                      </td>
                      <td className="font-mono px-4 py-3 text-right text-[var(--ink-secondary)] tabular-nums">
                        {stats.completedCount} / {s.tasks.length}
                        {stats.abortedCount > 0 && (
                          <span className="ml-1.5 font-sans text-xs text-[var(--err-fg)]">
                            （中止 {stats.abortedCount}）
                          </span>
                        )}
                      </td>
                      <td className="font-mono px-4 py-3 text-right text-[var(--ink-secondary)] tabular-nums">
                        {stats.totalSeconds !== null ? `${formatSeconds(stats.totalSeconds)} 秒` : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {s.exportedAt ? (
                          <span className="font-medium text-[var(--ok-fg)]">已匯出</span>
                        ) : (
                          <span className="text-[var(--ink-muted)]">尚未匯出</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onResumeSession(s.participantId)}
                            className="min-h-[34px] cursor-pointer whitespace-nowrap rounded-[6px] border border-[var(--border-strong)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--navy)] hover:text-[var(--navy)]"
                          >
                            檢視／繼續
                          </button>
                          <button
                            type="button"
                            onClick={() => onExportSession(s)}
                            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-[6px] border border-[var(--navy-border)] bg-[var(--navy-soft)] px-2.5 text-xs font-medium text-[var(--navy)] transition-colors hover:bg-blue-100"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            TXT
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            aria-label={`刪除 ${s.participantId} 紀錄`}
                            className="inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-line)] text-[var(--ink-muted)] transition-colors hover:border-[var(--err-border)] hover:bg-[var(--err-bg)] hover:text-[var(--err-fg)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Duplicate Participant ID Safeguard */}
      <ConfirmModal
        open={Boolean(duplicateSession)}
        title="已存在相同受測者編號"
        description={
          duplicateSession ? (
            <p>
              受測者編號 <strong className="font-mono text-[var(--ink-primary)]">{duplicateSession.participantId}</strong> 已有保存的實驗紀錄（{duplicateSession.experimentDate}）。為避免覆蓋資料，建議直接「檢視／繼續」該筆紀錄，或返回更換新的編號。
            </p>
          ) : null
        }
        confirmLabel="檢視／繼續原紀錄"
        cancelLabel="返回修改編號"
        onConfirm={() => {
          if (duplicateSession) {
            onResumeSession(duplicateSession.participantId);
          }
          setDuplicateSession(null);
        }}
        onCancel={() => setDuplicateSession(null)}
      />

      {/* Delete Saved Record Confirm */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="確定刪除此位受測者紀錄？"
        tone="danger"
        description={
          deleteTarget ? (
            <p>
              刪除後將無法復原受測者 <strong className="font-mono text-[var(--ink-primary)]">{deleteTarget.participantId}</strong> 的計時資料。
              {!deleteTarget.exportedAt && (
                <span className="mt-2 block font-medium text-[var(--err-fg)]">
                  提醒：此筆紀錄尚未匯出 TXT 檔案。
                </span>
              )}
            </p>
          ) : null
        }
        confirmLabel="確認刪除"
        onConfirm={() => {
          if (deleteTarget) onDeleteSession(deleteTarget.participantId);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
