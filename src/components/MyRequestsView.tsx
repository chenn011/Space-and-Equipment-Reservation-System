import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { silentTaskComplete, silentTaskStart } from '../lib/silentTracker';
import {
  EQUIPMENT_LIST,
  formatDateWithWeekday,
  formatHourRange,
} from '../shared/catalog';
import type { BookingRecord } from '../types/booking';
import { BookingStatusBadge } from './StatusPill';

type StatusGroup = 'active' | 'completed' | 'closed';

const PROGRESS_STEPS = [
  '送出申請',
  '系辦審核',
  '核准，到系辦領取',
  '使用後歸還',
];

function getProgressIndex(status: BookingRecord['status']): number {
  switch (status) {
    case '審核中':
      return 1;
    case '已核准待領取':
      return 2;
    case '使用中':
      return 3;
    case '已完成':
      return 4;
    default:
      return 0;
  }
}

function getNextStepText(b: BookingRecord): string {
  switch (b.status) {
    case '審核中':
      return '下一步：等待系辦審核，核准後才能領取使用。';
    case '已核准待領取':
      return b.type === 'room' && b.roomCode === '201'
        ? '下一步：請於借用時間至系辦櫃台領取 201 電子門禁卡。'
        : '下一步：請於借用時間至系辦櫃台領取鑰匙或器材。';
    case '使用中':
      return '下一步：使用完畢請保持整潔，並於期限前歸還系辦。';
    case '已完成':
      return '此筆借用已歸還結案。';
    case '已退回':
      return '下一步：請依退回原因修改內容並重新送出審核。';
    case '已取消':
      return '此筆申請已取消，時段或數量已釋出。';
  }
}

export function MyRequestsView() {
  const {
    myBookings,
    newlySubmittedId,
    setActiveTab,
    openRoomForm,
    openEquipmentForm,
    bumpDataVersion,
    showToast,
    reviewTestMode,
    setReviewTestMode,
    resetDemoData,
  } = useApp();

  const [group, setGroup] = useState<StatusGroup>('active');
  const [typeFilter, setTypeFilter] = useState<'all' | 'room' | 'equipment'>('all');
  const [sortBy, setSortBy] = useState<'latest' | 'useDate'>('latest');
  const [expandedId, setExpandedId] = useState<string | null>(newlySubmittedId);
  const [cancelTarget, setCancelTarget] = useState<BookingRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<BookingRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [aiDraftLoading, setAiDraftLoading] = useState(false);

  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (!newlySubmittedId) return;
    setGroup('active');
    setTypeFilter('all');
    setExpandedId(newlySubmittedId);
    const timer = window.setTimeout(() => {
      const el = cardRefs.current[newlySubmittedId];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [newlySubmittedId]);

  useEffect(() => {
    if (myBookings.length === 0) return;
    silentTaskStart('task-05');
    const dwellTimer = window.setTimeout(() => {
      silentTaskComplete('task-05');
      silentTaskStart('task-06');
    }, 1500);
    return () => window.clearTimeout(dwellTimer);
  }, [myBookings.length]);

  const getTitle = (b: BookingRecord): string => {
    if (b.type === 'room') {
      return `${b.roomCode} · ${formatDateWithWeekday(b.date || '')} · ${formatHourRange(
        b.startHour || 0,
        b.endHour || 0
      )}`;
    }
    const eq = EQUIPMENT_LIST.find((e) => e.id === b.equipmentId);
    return `${eq?.name || b.equipmentId} ×${b.quantity} · ${formatDateWithWeekday(
      b.borrowDate || ''
    )}`;
  };

  const getUseDate = (b: BookingRecord): string =>
    b.type === 'room' ? b.date || '' : b.borrowDate || '';

  const filtered = useMemo(() => {
    const list = myBookings.filter((b) => {
      if (group === 'active' && !['審核中', '已核准待領取', '使用中'].includes(b.status)) {
        return false;
      }
      if (group === 'completed' && b.status !== '已完成') return false;
      if (group === 'closed' && !['已退回', '已取消'].includes(b.status)) return false;
      if (typeFilter !== 'all' && b.type !== typeFilter) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'latest') {
        return b.createdAt.localeCompare(a.createdAt);
      }
      return getUseDate(a).localeCompare(getUseDate(b));
    });
  }, [myBookings, group, typeFilter, sortBy]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    const res = await api.cancelBooking(cancelTarget.id);
    if (res.ok) {
      silentTaskComplete('task-06');
      showToast('已取消申請，該時段或器材數量已釋出');
      bumpDataVersion();
    } else {
      showToast(res.data.error || '取消失敗');
    }
    setCancelTarget(null);
  };

  const handleReviewAction = async (
    id: string,
    action: 'approve' | 'reject' | 'pickup' | 'return',
    reason?: string
  ) => {
    const res = await api.reviewBooking(id, action, reason);
    if (res.ok) {
      bumpDataVersion();
      showToast('測試審核狀態已更新');
      if (action === 'reject') {
        setRejectTarget(null);
        setRejectReason('');
      }
    } else {
      showToast(res.data.error || '操作失敗');
    }
  };

  const handleAiDraftRejection = async () => {
    if (!rejectTarget) return;
    setAiDraftLoading(true);
    const res = await api.aiDraftRejection(
      getTitle(rejectTarget),
      rejectReason || '時段或用途需進一步補充確認'
    );
    setAiDraftLoading(false);
    if (res.ok && res.data.reason) {
      setRejectReason(res.data.reason);
    } else {
      showToast(res.data.error || 'AI 暫時無法產生退回說明');
    }
  };

  if (myBookings.length === 0) {
    return (
      <div className="fade-in-soft space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
          我的申請
        </h1>
        <div
          style={{ boxShadow: 'var(--shadow-card)' }}
          className="rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-6 py-16 text-center"
        >
          <p className="text-lg font-bold text-[var(--ink-primary)]">還沒有申請紀錄</p>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            送出教室或器材申請後，即可在這裡追蹤審核進度與領取狀態。
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('rooms')}
            className="mt-6 min-h-[44px] cursor-pointer rounded-[12px] bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
          >
            去借教室
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-4 pt-2 text-xs text-[var(--ink-muted)]">
          <button
            type="button"
            onClick={() => void resetDemoData()}
            className="cursor-pointer underline-offset-4 hover:text-[var(--ink-primary)] hover:underline"
          >
            重置示範資料
          </button>
          <button
            type="button"
            onClick={() => setReviewTestMode(!reviewTestMode)}
            className="cursor-pointer underline-offset-4 hover:text-[var(--ink-primary)] hover:underline"
          >
            {reviewTestMode ? '關閉審核測試模式' : '審核測試模式'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fade-in-soft space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
            我的申請
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            僅顯示您自己的申請紀錄與進度。
          </p>
        </div>
        {reviewTestMode && (
          <div className="rounded-[10px] border border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--st-warn-fg)]">
            已開啟審核測試模式：可模擬通過、退回、領取與歸還
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="申請狀態分頁">
          {(
            [
              { id: 'active', label: '進行中' },
              { id: 'completed', label: '已完成' },
              { id: 'closed', label: '退回與取消' },
            ] as const
          ).map((tab) => {
            const active = group === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setGroup(tab.id)}
                className={`min-h-[42px] cursor-pointer rounded-[10px] border px-4 text-sm font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
                    : 'border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: '全部' },
                { id: 'room', label: '教室' },
                { id: 'equipment', label: '器材' },
              ] as const
            ).map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTypeFilter(tf.id)}
                className={`min-h-[38px] cursor-pointer rounded-[10px] border px-3 text-xs font-medium ${
                  typeFilter === tf.id
                    ? 'border-[var(--border-strong)] bg-[var(--bg-elevated)] font-semibold text-[var(--ink-primary)]'
                    : 'border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'latest' | 'useDate')}
            aria-label="排序方式"
            className="h-10 rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="latest">最新送出優先</option>
            <option value="useDate">依使用日期排序</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-6 py-10 text-center text-sm text-[var(--ink-muted)]">
          此分類目前沒有符合條件的申請紀錄。
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((b) => {
            const isNew = b.id === newlySubmittedId;
            const progressIdx = getProgressIndex(b.status);
            const showProgress =
              isNew ||
              expandedId === b.id ||
              ['審核中', '已核准待領取', '使用中'].includes(b.status);
            const canModify = b.status === '審核中' || b.status === '已核准待領取';

            return (
              <article
                key={b.id}
                ref={(el) => {
                  cardRefs.current[b.id] = el;
                }}
                style={!isNew ? { boxShadow: 'var(--shadow-card)' } : undefined}
                className={`rounded-[16px] p-5 transition-colors ${
                  isNew
                    ? 'newly-submitted-card'
                    : 'border border-[var(--border-line)] bg-[var(--bg-surface)]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    {isNew && (
                      <span className="mb-2 inline-flex items-center rounded-[8px] bg-[var(--accent)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-ink)]">
                        剛剛送出
                      </span>
                    )}
                    <h2 className="font-num text-lg font-bold leading-snug text-[var(--ink-primary)]">
                      {getTitle(b)}
                    </h2>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">
                      <span>{b.ownerName}</span>
                      <span className="mx-1.5">·</span>
                      <span>
                        {b.type === 'room'
                          ? `${b.projectTitle || b.purposeCategory}（${b.headcount} 人）`
                          : b.purposeText}
                      </span>
                      <span className="mx-1.5">·</span>
                      <span className="font-num">{b.refNo}</span>
                    </p>
                  </div>

                  <div className="shrink-0 self-start">
                    <BookingStatusBadge status={b.status} />
                  </div>
                </div>

                {showProgress && !['已退回', '已取消'].includes(b.status) && (
                  <div className="mt-4 border-t border-[var(--border-line)] pt-4">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {PROGRESS_STEPS.map((label, idx) => {
                        const done = idx < progressIdx;
                        const current = idx === progressIdx;
                        return (
                          <div
                            key={label}
                            className={`flex items-center gap-2 rounded-[8px] border px-2.5 py-1.5 text-xs font-medium ${
                              done
                                ? 'border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] text-[var(--st-avail-fg)]'
                                : current
                                ? 'border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] text-[var(--st-warn-fg)]'
                                : 'border-[var(--border-line)] bg-[var(--bg-input)] text-[var(--ink-faint)]'
                            }`}
                          >
                            <span
                              className={`font-num flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                                done
                                  ? 'bg-[var(--st-avail-fg)] text-white'
                                  : current
                                  ? 'bg-[var(--st-warn-fg)] text-white'
                                  : 'bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
                              }`}
                            >
                              {done ? <Check className="h-3 w-3" /> : idx + 1}
                            </span>
                            <span className="leading-tight">{label}</span>
                          </div>
                        );
                      })}
                    </div>
                    <p className="mt-2.5 text-xs text-[var(--ink-muted)]">
                      {getNextStepText(b)}
                    </p>
                  </div>
                )}

                {b.status === '已退回' && (
                  <div className="mt-4 flex items-start gap-2 rounded-[10px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-4 py-3 text-sm text-[var(--st-err-fg)]">
                    <RotateCcw className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-bold">退回原因</div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--st-err-body)]">
                        {b.rejectReason || '請確認申請資料並重新送出。'}
                      </p>
                    </div>
                  </div>
                )}

                {b.status === '已取消' && (
                  <p className="mt-3 text-xs text-[var(--ink-muted)]">{getNextStepText(b)}</p>
                )}

                <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border-line)] pt-3.5">
                  {b.status === '已退回' && (
                    <button
                      type="button"
                      onClick={() =>
                        b.type === 'room'
                          ? openRoomForm({ editBooking: b })
                          : openEquipmentForm({ editBooking: b })
                      }
                      className="min-h-[44px] cursor-pointer rounded-[12px] bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                    >
                      修改並重新送出
                    </button>
                  )}

                  {canModify && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          b.type === 'room'
                            ? openRoomForm({ editBooking: b })
                            : openEquipmentForm({ editBooking: b })
                        }
                        className="min-h-[44px] cursor-pointer rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-4 text-sm font-medium text-[var(--ink-primary)] hover:border-[var(--accent)]"
                      >
                        修改
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelTarget(b)}
                        className="min-h-[44px] cursor-pointer rounded-[12px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-4 text-sm font-medium text-[var(--st-err-fg)] hover:bg-[var(--st-err-hover)]"
                      >
                        取消申請
                      </button>
                    </>
                  )}

                  {reviewTestMode && (
                    <div className="ml-auto flex flex-wrap gap-2">
                      {b.status === '審核中' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleReviewAction(b.id, 'approve')}
                            className="min-h-[40px] cursor-pointer rounded-[10px] border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] px-3 text-xs font-semibold text-[var(--st-avail-fg)] hover:bg-[var(--st-avail-hover)]"
                          >
                            測試：通過審核
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget(b);
                              setRejectReason('');
                            }}
                            className="min-h-[40px] cursor-pointer rounded-[10px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-3 text-xs font-semibold text-[var(--st-err-fg)] hover:bg-[var(--st-err-hover)]"
                          >
                            測試：退回
                          </button>
                        </>
                      )}
                      {b.status === '已核准待領取' && (
                        <button
                          type="button"
                          onClick={() => void handleReviewAction(b.id, 'pickup')}
                          className="min-h-[40px] cursor-pointer rounded-[10px] border border-[var(--st-info-border)] bg-[var(--st-info-bg)] px-3 text-xs font-semibold text-[var(--st-info-fg)]"
                        >
                          測試：標記已領取
                        </button>
                      )}
                      {b.status === '使用中' && (
                        <button
                          type="button"
                          onClick={() => void handleReviewAction(b.id, 'return')}
                          className="min-h-[40px] cursor-pointer rounded-[10px] border border-[var(--st-muted-border)] bg-[var(--st-muted-bg)] px-3 text-xs font-semibold text-[var(--st-muted-fg)]"
                        >
                          測試：標記已歸還
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-5 border-t border-[var(--border-line)] pt-4 text-xs text-[var(--ink-muted)]">
        <button
          type="button"
          onClick={() => void resetDemoData()}
          className="cursor-pointer underline-offset-4 hover:text-[var(--ink-primary)] hover:underline"
        >
          重置示範資料
        </button>
        <button
          type="button"
          onClick={() => setReviewTestMode(!reviewTestMode)}
          className="cursor-pointer underline-offset-4 hover:text-[var(--ink-primary)] hover:underline"
        >
          {reviewTestMode ? '關閉審核測試模式' : '審核測試模式'}
        </button>
      </div>

      {cancelTarget && (
        <div
          style={{ backgroundColor: 'var(--overlay-scrim)' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div
            style={{ boxShadow: 'var(--shadow-modal)' }}
            className="fade-in-soft w-full max-w-md rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6"
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">確定要取消這筆申請嗎？</h2>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              取消後將立即釋出原時段或器材數量，無法復原。
            </p>
            <div className="mt-4 rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-input)] px-4 py-3 text-sm font-medium text-[var(--ink-primary)]">
              <div className="font-num">{getTitle(cancelTarget)}</div>
              <div className="font-num mt-0.5 text-xs text-[var(--ink-muted)]">
                {cancelTarget.refNo}
              </div>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="min-h-[44px] cursor-pointer rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-5 text-sm font-medium text-[var(--ink-primary)]"
              >
                保留申請
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCancel()}
                className="min-h-[44px] cursor-pointer rounded-[12px] bg-[#E11D48] px-5 text-sm font-semibold text-white hover:bg-[#BE123C]"
              >
                確認取消
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectTarget && (
        <div
          style={{ backgroundColor: 'var(--overlay-scrim)' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div
            style={{ boxShadow: 'var(--shadow-modal)' }}
            className="fade-in-soft w-full max-w-md rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6"
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">測試：退回申請</h2>
            <p className="font-num mt-1 text-xs text-[var(--ink-muted)]">{getTitle(rejectTarget)}</p>
            <label htmlFor="reject-reason-input" className="mt-4 mb-1.5 block text-sm font-medium text-[var(--ink-secondary)]">
              退回原因
            </label>
            <textarea
              id="reject-reason-input"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="例如：該時段臨時安排課程，請改選其他時段"
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] p-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAiDraftRejection}
              disabled={aiDraftLoading}
              className="mt-2 inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] px-3 text-xs font-medium text-[var(--accent-soft-ink)] hover:border-[var(--accent)]"
            >
              {aiDraftLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              )}
              <span>AI 協助撰寫退回說明</span>
            </button>
            <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                }}
                className="min-h-[44px] cursor-pointer rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-4 text-sm font-medium text-[var(--ink-primary)]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void handleReviewAction(rejectTarget.id, 'reject', rejectReason)}
                className="min-h-[44px] cursor-pointer rounded-[12px] bg-[#E11D48] px-5 text-sm font-semibold text-white hover:bg-[#BE123C]"
              >
                確認退回
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
