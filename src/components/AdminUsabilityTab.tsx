import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  Download,
  FileText,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Timer,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  buildUsabilityExportFilename,
  buildUsabilityTxtReport,
  computeUsabilityStats,
  formatUsabilitySeconds,
  getTodayWallDate,
  getUsabilitySourceLabel,
} from '../shared/usability';
import type {
  UsabilitySession,
  UsabilityTaskId,
  UsabilityTaskRecord,
} from '../types/booking';

interface AdminUsabilityTabProps {
  showToast: (msg: string) => void;
  onUnauthorized: () => void;
}

interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'warning' | 'accent';
  onConfirm: () => Promise<void> | void;
}

function AdminConfirmModal({
  state,
  busy,
  onCancel,
}: {
  state: ConfirmDialogState | null;
  busy: boolean;
  onCancel: () => void;
}) {
  if (!state) return null;

  const confirmBtnClass =
    state.tone === 'danger'
      ? 'bg-[var(--st-err-fg)] text-white hover:opacity-90'
      : state.tone === 'warning'
        ? 'bg-[var(--st-warn-fg)] text-white hover:opacity-90'
        : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="usability-confirm-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        style={{ boxShadow: 'var(--shadow-modal)' }}
        className="fade-in-soft w-full max-w-md rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] text-[var(--st-warn-fg)]">
              <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <h3
              id="usability-confirm-title"
              className="text-base font-bold text-[var(--ink-primary)]"
            >
              {state.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="關閉確認視窗"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          {state.description}
        </p>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[42px] cursor-pointer rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-4 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            取消
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void state.onConfirm()}
            className={`min-h-[42px] cursor-pointer rounded-[10px] px-4 text-sm font-semibold transition-opacity disabled:opacity-60 ${confirmBtnClass}`}
          >
            {busy ? '處理中…' : state.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function TaskStatusChip({ status }: { status: UsabilityTaskRecord['status'] }) {
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--st-avail-fg)]">
        <Check className="h-3 w-3" aria-hidden="true" />
        完成
      </span>
    );
  }
  if (status === 'aborted') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--st-err-fg)]">
        <Ban className="h-3 w-3" aria-hidden="true" />
        中止
      </span>
    );
  }
  if (status === 'running') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--st-warn-fg)]">
        <Timer className="h-3 w-3" aria-hidden="true" />
        計時中
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-line)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-muted)]">
      未完成
    </span>
  );
}

function findNextUnresolvedTaskId(tasks: UsabilityTaskRecord[]): UsabilityTaskId {
  const pending = tasks.find((t) => t.status === 'pending' || t.status === 'running');
  return pending ? pending.id : tasks[tasks.length - 1].id;
}

export function AdminUsabilityTab({ showToast, onUnauthorized }: AdminUsabilityTabProps) {
  const [sessions, setSessions] = useState<UsabilitySession[]>([]);
  const [activeParticipantId, setActiveParticipantId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<UsabilityTaskId>('task-01');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Create participant form fields
  const [newParticipantId, setNewParticipantId] = useState('');
  const [newExperimentDate, setNewExperimentDate] = useState(() => getTodayWallDate());
  const [newNotes, setNewNotes] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  // Confirm dialog state
  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);

  // High-precision client stopwatch refs (performance.now()) for manual timing
  const manualPerfStartRef = useRef<{ sessionKey: string; taskId: UsabilityTaskId; perfStart: number; wallStart: number } | null>(null);
  const [displaySeconds, setDisplaySeconds] = useState<number>(0);

  const selectedSession = useMemo(
    () => sessions.find((s) => s.participantId === selectedId) || null,
    [sessions, selectedId]
  );

  const activeTask = useMemo(() => {
    if (!selectedSession) return null;
    return selectedSession.tasks.find((t) => t.id === selectedTaskId) || selectedSession.tasks[0];
  }, [selectedSession, selectedTaskId]);

  const selectedStats = useMemo(
    () => (selectedSession ? computeUsabilityStats(selectedSession.tasks) : null),
    [selectedSession]
  );

  const fetchSessions = useCallback(
    async (silent = false) => {
      if (silent) setSyncing(true);
      else setLoading(true);
      const res = await api.adminGetUsabilitySessions();
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (res.ok) {
        const list = Array.isArray(res.data.sessions) ? res.data.sessions : [];
        const activeId = res.data.activeParticipantId || null;
        setSessions(list);
        setActiveParticipantId(activeId);
        setSelectedId((prev) => {
          if (prev && list.some((s) => s.participantId === prev)) return prev;
          if (activeId && list.some((s) => s.participantId === activeId)) return activeId;
          return list[0]?.participantId || null;
        });
      }
      if (silent) setSyncing(false);
      else setLoading(false);
    },
    [onUnauthorized]
  );

  useEffect(() => {
    void fetchSessions(false);
    // Periodically pull silent background events from student side while tab is open
    const interval = window.setInterval(() => {
      void fetchSessions(true);
    }, 4000);
    return () => window.clearInterval(interval);
  }, [fetchSessions]);

  // Keep selectedTaskId valid when switching sessions
  useEffect(() => {
    if (!selectedSession) return;
    if (!selectedSession.tasks.some((t) => t.id === selectedTaskId)) {
      setSelectedTaskId(findNextUnresolvedTaskId(selectedSession.tasks));
    }
  }, [selectedSession, selectedTaskId]);

  // Live animation loop for high-precision stopwatch display
  useEffect(() => {
    if (!selectedSession || !activeTask) {
      setDisplaySeconds(0);
      return;
    }

    if (activeTask.status === 'completed' && typeof activeTask.durationSeconds === 'number') {
      setDisplaySeconds(activeTask.durationSeconds);
      return;
    }

    if (activeTask.status !== 'running') {
      setDisplaySeconds(0);
      return;
    }

    let rafId = 0;
    const tick = () => {
      const ref = manualPerfStartRef.current;
      if (
        ref &&
        ref.sessionKey === selectedSession.participantId &&
        ref.taskId === activeTask.id
      ) {
        setDisplaySeconds(Math.max(0, (performance.now() - ref.perfStart) / 1000));
      } else if (typeof activeTask.runningWallStartMs === 'number') {
        setDisplaySeconds(Math.max(0, (Date.now() - activeTask.runningWallStartMs) / 1000));
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [selectedSession, activeTask]);

  const replaceSessionInList = useCallback((updated: UsabilitySession) => {
    setSessions((prev) =>
      prev.map((s) => (s.participantId === updated.participantId ? updated : s))
    );
  }, []);

  const handleCreateSession = async (e: FormEvent) => {
    e.preventDefault();
    const id = newParticipantId.trim();
    if (!id) {
      setCreateError('請輸入受測者編號（例如 P001）。');
      return;
    }
    setCreateError(null);
    setBusyAction(true);
    const res = await api.adminCreateUsabilitySession({
      participantId: id,
      experimentDate: newExperimentDate || getTodayWallDate(),
      notes: newNotes.trim(),
      setActive: true,
    });
    setBusyAction(false);
    if (res.status === 401) {
      onUnauthorized();
      return;
    }
    if (!res.ok || !res.data.session) {
      setCreateError(res.data.error || '建立受測者紀錄失敗。');
      return;
    }
    const created = res.data.session;
    setSessions((prev) => [created, ...prev]);
    setActiveParticipantId(res.data.activeParticipantId ?? created.participantId);
    setSelectedId(created.participantId);
    setSelectedTaskId('task-01');
    setNewParticipantId('');
    setNewNotes('');
    setNewExperimentDate(getTodayWallDate());
    setShowCreateForm(false);
    manualPerfStartRef.current = null;
    showToast(`已建立 ${created.participantId}，並設為接收前台自動偵測紀錄`);
  };

  const handleRequestNewParticipant = () => {
    const hasUnexportedData =
      selectedSession &&
      !selectedSession.exportedAt &&
      selectedSession.tasks.some((t) => t.status === 'completed' || t.status === 'aborted');

    if (hasUnexportedData && selectedSession) {
      setConfirmState({
        title: '尚有未匯出的實驗紀錄',
        description: `受測者「${selectedSession.participantId}」已有計時結果尚未匯出 TXT。確定要先新增下一位受測者嗎？（舊紀錄仍會保留在下方清單中，隨時可再匯出。）`,
        confirmLabel: '仍要新增受測者',
        tone: 'warning',
        onConfirm: () => {
          setConfirmState(null);
          setShowCreateForm(true);
        },
      });
    } else {
      setShowCreateForm(true);
    }
  };

  const handleSetActive = async (participantId: string | null) => {
    setBusyAction(true);
    const res = await api.adminSetActiveUsability(participantId);
    setBusyAction(false);
    if (res.status === 401) {
      onUnauthorized();
      return;
    }
    if (!res.ok) {
      showToast(res.data.error || '更新接收狀態失敗');
      return;
    }
    setActiveParticipantId(res.data.activeParticipantId ?? null);
    showToast(
      participantId
        ? `前台自動偵測紀錄將寫入「${participantId}」`
        : '已取消指定，前台操作將自動建立 AUTO 紀錄'
    );
  };

  const handleStartTask = async () => {
    if (!selectedSession || !activeTask) return;
    if (activeTask.status === 'running' || activeTask.status === 'completed' || activeTask.status === 'aborted') {
      return;
    }
    const perfNow = performance.now();
    const wallNow = Date.now();
    manualPerfStartRef.current = {
      sessionKey: selectedSession.participantId,
      taskId: activeTask.id,
      perfStart: perfNow,
      wallStart: wallNow,
    };
    setBusyAction(true);
    const res = await api.adminUsabilityTaskAction(selectedSession.participantId, {
      taskId: activeTask.id,
      action: 'start',
      wallStartMs: wallNow,
    });
    setBusyAction(false);
    if (res.status === 401) {
      onUnauthorized();
      return;
    }
    if (!res.ok || !res.data.session) {
      manualPerfStartRef.current = null;
      showToast(res.data.error || '開始計時失敗');
      return;
    }
    replaceSessionInList(res.data.session);
  };

  const handleCompleteTask = async () => {
    if (!selectedSession || !activeTask || activeTask.status !== 'running') return;
    const ref = manualPerfStartRef.current;
    const wallEnd = Date.now();
    let elapsedSec: number;
    let wallStart = activeTask.runningWallStartMs ?? wallEnd;

    if (ref && ref.sessionKey === selectedSession.participantId && ref.taskId === activeTask.id) {
      elapsedSec = Number(Math.max(0, (performance.now() - ref.perfStart) / 1000).toFixed(2));
      wallStart = ref.wallStart;
      manualPerfStartRef.current = null;
    } else {
      elapsedSec = Number(Math.max(0, (wallEnd - wallStart) / 1000).toFixed(2));
    }

    setBusyAction(true);
    const res = await api.adminUsabilityTaskAction(selectedSession.participantId, {
      taskId: activeTask.id,
      action: 'complete',
      durationSeconds: elapsedSec,
      wallStartMs: wallStart,
      wallEndMs: wallEnd,
    });
    setBusyAction(false);
    if (res.status === 401) {
      onUnauthorized();
      return;
    }
    if (!res.ok || !res.data.session) {
      showToast(res.data.error || '儲存完成時間失敗');
      return;
    }
    replaceSessionInList(res.data.session);
    setDisplaySeconds(elapsedSec);
    showToast(`${activeTask.code} 已完成（${formatUsabilitySeconds(elapsedSec)} 秒）`);

    // Automatically advance to next unresolved task
    const nextPending = res.data.session.tasks.find(
      (t) => t.id !== activeTask.id && (t.status === 'pending' || t.status === 'running')
    );
    if (nextPending) {
      setSelectedTaskId(nextPending.id);
    }
  };

  const handleConfirmResetTask = () => {
    if (!selectedSession || !activeTask) return;
    setConfirmState({
      title: `重新計時 ${activeTask.code}？`,
      description: `確定要清除「${activeTask.code}：${activeTask.name}」目前的計時結果並歸零重測嗎？此動作無法復原。`,
      confirmLabel: '確定重新計時',
      tone: 'warning',
      onConfirm: async () => {
        setBusyAction(true);
        const res = await api.adminUsabilityTaskAction(selectedSession.participantId, {
          taskId: activeTask.id,
          action: 'reset',
        });
        setBusyAction(false);
        setConfirmState(null);
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        if (!res.ok || !res.data.session) {
          showToast(res.data.error || '重置計時失敗');
          return;
        }
        if (
          manualPerfStartRef.current?.sessionKey === selectedSession.participantId &&
          manualPerfStartRef.current?.taskId === activeTask.id
        ) {
          manualPerfStartRef.current = null;
        }
        setDisplaySeconds(0);
        replaceSessionInList(res.data.session);
        showToast(`${activeTask.code} 已重置為待計時狀態`);
      },
    });
  };

  const handleConfirmAbortTask = () => {
    if (!selectedSession || !activeTask) return;
    setConfirmState({
      title: `中止 ${activeTask.code}？`,
      description: `確定將「${activeTask.code}：${activeTask.name}」標記為「任務中止」嗎？中止的任務不會計入有效完成時間與平均數。`,
      confirmLabel: '標記為任務中止',
      tone: 'danger',
      onConfirm: async () => {
        setBusyAction(true);
        const res = await api.adminUsabilityTaskAction(selectedSession.participantId, {
          taskId: activeTask.id,
          action: 'abort',
          wallEndMs: Date.now(),
        });
        setBusyAction(false);
        setConfirmState(null);
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        if (!res.ok || !res.data.session) {
          showToast(res.data.error || '標記中止失敗');
          return;
        }
        if (
          manualPerfStartRef.current?.sessionKey === selectedSession.participantId &&
          manualPerfStartRef.current?.taskId === activeTask.id
        ) {
          manualPerfStartRef.current = null;
        }
        replaceSessionInList(res.data.session);
        showToast(`${activeTask.code} 已標記為任務中止`);

        const nextPending = res.data.session.tasks.find(
          (t) => t.id !== activeTask.id && (t.status === 'pending' || t.status === 'running')
        );
        if (nextPending) {
          setSelectedTaskId(nextPending.id);
        }
      },
    });
  };

  const handleDeleteSession = (session: UsabilitySession) => {
    setConfirmState({
      title: `刪除受測者「${session.participantId}」？`,
      description: '刪除後該受測者的六項任務計時紀錄將永久移除，建議先匯出 TXT 備份。',
      confirmLabel: '確定刪除',
      tone: 'danger',
      onConfirm: async () => {
        setBusyAction(true);
        const res = await api.adminDeleteUsabilitySession(session.participantId);
        setBusyAction(false);
        setConfirmState(null);
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        if (!res.ok) {
          showToast(res.data.error || '刪除紀錄失敗');
          return;
        }
        setSessions((prev) => {
          const next = prev.filter((s) => s.participantId !== session.participantId);
          setSelectedId((curr) =>
            curr === session.participantId ? next[0]?.participantId || null : curr
          );
          return next;
        });
        setActiveParticipantId(res.data.activeParticipantId ?? null);
        showToast(`已刪除「${session.participantId}」`);
      },
    });
  };

  const handleExportTxt = async (session: UsabilitySession) => {
    setExportingId(session.participantId);
    try {
      const res = await fetch(api.adminUsabilityExportUrl(session.participantId), {
        method: 'GET',
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        showToast('匯出 TXT 失敗，請稍後再試');
        return;
      }
      const blob = await res.blob();
      const filename = buildUsabilityExportFilename(session);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(`已匯出 ${filename}`);
      void fetchSessions(true);
    } catch {
      showToast('匯出 TXT 時發生網路錯誤');
    } finally {
      setExportingId(null);
    }
  };

  const txtPreview = useMemo(
    () => (selectedSession ? buildUsabilityTxtReport(selectedSession) : ''),
    [selectedSession]
  );

  const completedRatio = useMemo(() => {
    if (!selectedSession) return 0;
    const done = selectedSession.tasks.filter(
      (t) => t.status === 'completed' || t.status === 'aborted'
    ).length;
    return Math.round((done / selectedSession.tasks.length) * 100);
  }, [selectedSession]);

  return (
    <div className="space-y-6">
      {/* Section Heading & Top Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
            使用性測試計時中心
          </h1>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            前台學生操作時系統會於背景靜默記錄六項任務時間（受測者端完全不可見）；主持人亦可在此手動啟停計時並匯出 UTF-8 TXT 實驗紀錄。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRequestNewParticipant}
            className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>新增受測者</span>
          </button>
          <button
            type="button"
            disabled={syncing || loading}
            onClick={() => void fetchSessions(true)}
            className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>同步前台紀錄</span>
          </button>
        </div>
      </div>

      {/* Active Frontend Listener Banner */}
      <div className="flex flex-col gap-3 rounded-[14px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 sm:items-center">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border ${
              activeParticipantId
                ? 'border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] text-[var(--st-avail-fg)]'
                : 'border-[var(--st-info-border)] bg-[var(--st-info-bg)] text-[var(--st-info-fg)]'
            }`}
          >
            <Radio className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              {activeParticipantId
                ? `目前接收前台靜默計時：${activeParticipantId}`
                : '尚未指定接收前台計時的受測者編號'}
            </p>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              {activeParticipantId
                ? '學生於前台登入並操作借教室、查時段、送出與取消申請時，時間會自動寫入此受測者。'
                : '學生於前台操作時，系統仍會自動建立 AUTO-學號-日期 紀錄，不漏記任何測試流程。'}
            </p>
          </div>
        </div>
        {activeParticipantId && (
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleSetActive(null)}
            className="min-h-[38px] shrink-0 cursor-pointer rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-input)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            解除指定
          </button>
        )}
      </div>

      {/* Create Participant Form (inline drawer card) */}
      {(showCreateForm || (!loading && sessions.length === 0)) && (
        <section
          style={{ boxShadow: 'var(--shadow-card)' }}
          className="fade-in-soft rounded-[16px] border border-[var(--accent-soft-border)] bg-[var(--bg-surface)] p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                建立受測者基本資料
              </h2>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                建立後將自動設為目前接收前台操作的受測者編號，並可立即使用手動計時器。
              </p>
            </div>
            {sessions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setCreateError(null);
                }}
                aria-label="關閉新增表單"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <form onSubmit={handleCreateSession} className="mt-4 grid gap-4 md:grid-cols-12">
            <div className="md:col-span-3">
              <label
                htmlFor="ut-participant-id"
                className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                受測者編號 <span className="text-[var(--st-err-fg)]">*</span>
              </label>
              <input
                id="ut-participant-id"
                type="text"
                value={newParticipantId}
                onChange={(e) => {
                  setNewParticipantId(e.target.value);
                  if (createError) setCreateError(null);
                }}
                placeholder="例如 P001"
                className="font-mono h-11 w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="ut-date"
                className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                實驗日期
              </label>
              <input
                id="ut-date"
                type="date"
                value={newExperimentDate}
                onChange={(e) => setNewExperimentDate(e.target.value)}
                className="font-mono h-11 w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
              />
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="ut-notes"
                className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                實驗備註（選填）
              </label>
              <input
                id="ut-notes"
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="例：手機版操作／第一次測試"
                className="h-11 w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
              />
            </div>

            <div className="flex items-end md:col-span-2">
              <button
                type="submit"
                disabled={busyAction}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>開始實驗</span>
              </button>
            </div>

            {createError && (
              <div className="md:col-span-12 rounded-[10px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-3.5 py-2 text-xs font-medium text-[var(--st-err-fg)]">
                {createError}
              </div>
            )}
          </form>
        </section>
      )}

      {loading ? (
        <div className="flex min-h-[24vh] items-center justify-center rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] text-sm text-[var(--ink-muted)]">
          載入使用性測試紀錄中…
        </div>
      ) : (
        selectedSession &&
        activeTask &&
        selectedStats && (
          <div className="grid gap-6 xl:grid-cols-12">
            {/* Left Main Stage: Task Progress + Giant Stopwatch + Overview */}
            <div className="space-y-6 xl:col-span-8">
              {/* Task Progress Bar */}
              <section
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-mono text-lg font-bold text-[var(--ink-primary)]">
                        {selectedSession.participantId}
                      </h2>
                      <span className="rounded-full border border-[var(--border-line)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs text-[var(--ink-secondary)]">
                        {selectedSession.experimentDate}
                      </span>
                      {selectedSession.autoCreated && (
                        <span className="rounded-full border border-[var(--st-info-border)] bg-[var(--st-info-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--st-info-fg)]">
                          自動建立
                        </span>
                      )}
                      {selectedSession.participantId === activeParticipantId && (
                        <span className="rounded-full border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--st-avail-fg)]">
                          接收前台事件中
                        </span>
                      )}
                    </div>
                    {selectedSession.notes && (
                      <p className="mt-1 text-xs text-[var(--ink-muted)]">
                        備註：{selectedSession.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedSession.participantId !== activeParticipantId && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => void handleSetActive(selectedSession.participantId)}
                        className="min-h-[38px] cursor-pointer rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)]"
                      >
                        設為接收前台
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={exportingId === selectedSession.participantId}
                      onClick={() => void handleExportTxt(selectedSession)}
                      className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {exportingId === selectedSession.participantId
                          ? '匯出中…'
                          : '匯出 TXT 實驗紀錄'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                    <span>任務進度</span>
                    <span className="font-mono font-semibold text-[var(--ink-secondary)]">
                      {selectedStats.completedCount + selectedStats.abortedCount} /{' '}
                      {selectedSession.tasks.length}（{completedRatio}%）
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                      style={{ width: `${completedRatio}%` }}
                    />
                  </div>
                </div>

                {/* Stepper Task 01 -> ... -> Task 06 */}
                <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1">
                  {selectedSession.tasks.map((t, idx) => {
                    const isSelected = t.id === activeTask.id;
                    const stepClass =
                      t.status === 'completed'
                        ? 'border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] text-[var(--st-avail-fg)]'
                        : t.status === 'aborted'
                          ? 'border-[var(--st-err-border)] bg-[var(--st-err-bg)] text-[var(--st-err-fg)]'
                          : t.status === 'running'
                            ? 'border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] text-[var(--st-warn-fg)]'
                            : 'border-[var(--border-line)] bg-[var(--bg-input)] text-[var(--ink-muted)]';

                    return (
                      <div key={t.id} className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(t.id)}
                          className={`flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold transition-all ${stepClass} ${
                            isSelected ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)]' : ''
                          }`}
                        >
                          {t.status === 'completed' && (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          {t.status === 'aborted' && (
                            <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span className="font-mono">{t.code}</span>
                        </button>
                        {idx < selectedSession.tasks.length - 1 && (
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--ink-faint)]" aria-hidden="true" />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Central Giant Stopwatch Focal Point */}
                <div className="mt-6 rounded-[14px] border border-[var(--border-line)] bg-[var(--bg-input)] px-5 py-8 text-center">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <span className="font-mono text-xs font-bold tracking-wider uppercase text-[var(--accent)]">
                      {activeTask.code}
                    </span>
                    <TaskStatusChip status={activeTask.status} />
                    {activeTask.source !== 'none' && (
                      <span className="rounded-full border border-[var(--border-line)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs text-[var(--ink-secondary)]">
                        {getUsabilitySourceLabel(activeTask.source)}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
                    {activeTask.name}
                  </h3>

                  <div
                    aria-live="polite"
                    className="font-mono mt-6 text-5xl font-bold tracking-tight tabular-nums text-[var(--ink-primary)] sm:text-7xl"
                  >
                    {activeTask.status === 'aborted'
                      ? '--.--'
                      : formatUsabilitySeconds(displaySeconds)}
                    <span className="ml-2 text-lg font-medium text-[var(--ink-muted)] sm:text-2xl">
                      {activeTask.status === 'aborted' ? '中止' : '秒'}
                    </span>
                  </div>

                  {(activeTask.startedAt || activeTask.endedAt) && (
                    <p className="font-mono mt-3 text-xs text-[var(--ink-muted)]">
                      開始：{activeTask.startedAt || '—'} · 結束：{activeTask.endedAt || '—'}
                    </p>
                  )}

                  {/* Timer Control Buttons */}
                  <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      disabled={
                        busyAction ||
                        activeTask.status === 'running' ||
                        activeTask.status === 'completed' ||
                        activeTask.status === 'aborted'
                      }
                      onClick={() => void handleStartTask()}
                      className="flex min-h-[46px] cursor-pointer items-center gap-2 rounded-[10px] bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      <span>開始計時</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction || activeTask.status !== 'running'}
                      onClick={() => void handleCompleteTask()}
                      className="flex min-h-[46px] cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] px-5 text-sm font-semibold text-[var(--st-avail-fg)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>完成任務</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction || activeTask.status === 'pending'}
                      onClick={handleConfirmResetTask}
                      className="flex min-h-[46px] cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>重新計時</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction || activeTask.status === 'aborted'}
                      onClick={handleConfirmAbortTask}
                      className="flex min-h-[46px] cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-4 text-sm font-semibold text-[var(--st-err-fg)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Ban className="h-4 w-4" aria-hidden="true" />
                      <span>任務中止</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Results Overview & 4 Metrics */}
              <section
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[var(--ink-primary)]">
                      實驗結果總覽
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                      僅採計真實操作紀錄；中止或未完成之任務不列入平均計算。
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPreview((p) => !p)}
                      className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-input)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{showPreview ? '隱藏 TXT 預覽' : '預覽 TXT 內容'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={exportingId === selectedSession.participantId}
                      onClick={() => void handleExportTxt(selectedSession)}
                      className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>下載 TXT 紀錄檔</span>
                    </button>
                  </div>
                </div>

                {/* 4 KPI cards */}
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] p-3.5">
                    <p className="text-xs text-[var(--ink-muted)]">總操作時間</p>
                    <p className="font-mono mt-1 text-xl font-bold tabular-nums text-[var(--ink-primary)]">
                      {selectedStats.totalSeconds !== null
                        ? `${formatUsabilitySeconds(selectedStats.totalSeconds)} s`
                        : '—'}
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] p-3.5">
                    <p className="text-xs text-[var(--ink-muted)]">平均操作時間</p>
                    <p className="font-mono mt-1 text-xl font-bold tabular-nums text-[var(--ink-primary)]">
                      {selectedStats.averageSeconds !== null
                        ? `${formatUsabilitySeconds(selectedStats.averageSeconds)} s`
                        : '—'}
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] p-3.5">
                    <p className="text-xs text-[var(--st-avail-fg)]">已完成任務</p>
                    <p className="font-mono mt-1 text-xl font-bold tabular-nums text-[var(--st-avail-fg)]">
                      {selectedStats.completedCount} / {selectedSession.tasks.length}
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] p-3.5">
                    <p className="text-xs text-[var(--ink-muted)]">未完成任務</p>
                    <p className="font-mono mt-1 text-xl font-bold tabular-nums text-[var(--ink-primary)]">
                      {selectedStats.incompleteCount}
                    </p>
                  </div>
                </div>

                {/* Results table */}
                <div className="mt-5 overflow-x-auto rounded-[12px] border border-[var(--border-line)]">
                  <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                    <thead className="border-b border-[var(--border-line)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--ink-secondary)]">
                      <tr>
                        <th className="px-4 py-3">任務編號</th>
                        <th className="px-4 py-3">任務名稱</th>
                        <th className="px-4 py-3 text-right">操作時間（秒）</th>
                        <th className="px-4 py-3">紀錄方式</th>
                        <th className="px-4 py-3">任務狀態</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-line)]">
                      {selectedSession.tasks.map((t) => {
                        const isSelected = t.id === activeTask.id;
                        return (
                          <tr
                            key={t.id}
                            onClick={() => setSelectedTaskId(t.id)}
                            className={`cursor-pointer transition-colors hover:bg-[var(--bg-elevated)] ${
                              isSelected ? 'bg-[var(--accent-soft-bg)]' : ''
                            }`}
                          >
                            <td className="font-mono px-4 py-3 text-xs font-semibold text-[var(--ink-primary)]">
                              {t.code}
                            </td>
                            <td className="px-4 py-3 text-[var(--ink-primary)]">{t.name}</td>
                            <td className="font-mono px-4 py-3 text-right font-semibold tabular-nums text-[var(--ink-primary)]">
                              {t.status === 'completed' && typeof t.durationSeconds === 'number'
                                ? formatUsabilitySeconds(t.durationSeconds)
                                : t.status === 'aborted'
                                  ? '中止'
                                  : '—'}
                            </td>
                            <td className="px-4 py-3 text-xs text-[var(--ink-muted)]">
                              {getUsabilitySourceLabel(t.source)}
                            </td>
                            <td className="px-4 py-3">
                              <TaskStatusChip status={t.status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {showPreview && (
                  <div className="mt-5">
                    <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                      <span>匯出檔案名稱：{buildUsabilityExportFilename(selectedSession)}</span>
                      <span>UTF-8 編碼</span>
                    </div>
                    <pre className="font-mono max-h-80 overflow-auto rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] p-4 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {txtPreview}
                    </pre>
                  </div>
                )}
              </section>
            </div>

            {/* Right Sidebar: Saved Participant Sessions */}
            <aside className="xl:col-span-4">
              <section
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--ink-primary)]">
                    已儲存受測者清單
                  </h2>
                  <span className="font-mono rounded-full border border-[var(--border-line)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
                    {sessions.length} 筆
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {sessions.map((s) => {
                    const stats = computeUsabilityStats(s.tasks);
                    const isSelected = s.participantId === selectedSession.participantId;
                    const isActive = s.participantId === activeParticipantId;

                    return (
                      <div
                        key={s.participantId}
                        onClick={() => setSelectedId(s.participantId)}
                        className={`cursor-pointer rounded-[12px] border p-3.5 transition-colors ${
                          isSelected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft-bg)]'
                            : 'border-[var(--border-line)] bg-[var(--bg-input)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono truncate text-sm font-bold text-[var(--ink-primary)]">
                                {s.participantId}
                              </span>
                              {isActive && (
                                <span className="rounded-full border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--st-avail-fg)]">
                                  接收中
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-[var(--ink-muted)]">
                              {s.experimentDate} · 完成{' '}
                              <span className="font-mono font-semibold text-[var(--ink-secondary)]">
                                {stats.completedCount}/{s.tasks.length}
                              </span>
                              {stats.totalSeconds !== null && (
                                <>
                                  {' · '}
                                  <span className="font-mono text-[var(--ink-secondary)]">
                                    {formatUsabilitySeconds(stats.totalSeconds)}s
                                  </span>
                                </>
                              )}
                            </p>
                            {s.exportedAt && (
                              <p className="mt-0.5 text-[11px] text-[var(--st-avail-fg)]">
                                已匯出：{s.exportedAt}
                              </p>
                            )}
                          </div>
                        </div>

                        <div
                          className="mt-3 flex flex-wrap items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {!isActive && (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => void handleSetActive(s.participantId)}
                              className="min-h-[32px] cursor-pointer rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)]"
                            >
                              設為接收前台
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={exportingId === s.participantId}
                            onClick={() => void handleExportTxt(s)}
                            className="flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[8px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]"
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                            <span>TXT</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSession(s)}
                            aria-label={`刪除 ${s.participantId}`}
                            className="ml-auto flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[8px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-2.5 text-xs font-medium text-[var(--st-err-fg)] hover:opacity-90"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <div className="mt-4 rounded-[14px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-4 text-xs leading-relaxed text-[var(--ink-muted)]">
                <p className="font-semibold text-[var(--ink-secondary)]">
                  自動偵測對應任務
                </p>
                <ul className="mt-2 space-y-1">
                  <li>Task 01：登入至點擊空間詳情／查詢時段</li>
                  <li>Task 02：檢視空間詳情彈窗至前往查詢</li>
                  <li>Task 03：進入時段查詢至開啟借用表單</li>
                  <li>Task 04：開啟借用表單至送出申請完成</li>
                  <li>Task 05：進入我的申請瀏覽預約紀錄</li>
                  <li>Task 06：停留後確認取消申請成功</li>
                </ul>
              </div>
            </aside>
          </div>
        )
      )}

      <AdminConfirmModal
        state={confirmState}
        busy={busyAction}
        onCancel={() => {
          if (!busyAction) setConfirmState(null);
        }}
      />
    </div>
  );
}
