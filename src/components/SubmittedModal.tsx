import { CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  EQUIPMENT_LIST,
  formatDateWithWeekday,
  formatHourRange,
} from '../shared/catalog';
import { BookingStatusBadge } from './StatusPill';

export function SubmittedModal() {
  const { submittedModal, closeSubmitted, jumpToBooking } = useApp();
  if (!submittedModal) return null;

  const { booking, isRevision } = submittedModal;
  const equip =
    booking.type === 'equipment'
      ? EQUIPMENT_LIST.find((e) => e.id === booking.equipmentId)
      : undefined;

  return (
    <div
      style={{ backgroundColor: 'var(--overlay-scrim)' }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submitted-title"
    >
      <div
        style={{ boxShadow: 'var(--shadow-modal)' }}
        className="fade-in-soft w-full max-w-md rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-[12px] border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] text-[var(--st-avail-fg)]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>

        <h2
          id="submitted-title"
          className="mt-4 text-xl font-bold text-[var(--ink-primary)]"
        >
          {isRevision ? '修改已送出，將重新審核' : '申請已送出！'}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
          目前等待系辦審核，核准後才能借用
        </p>

        <dl className="mt-5 space-y-2.5 border-y border-[var(--border-line)] py-4 text-sm">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="shrink-0 text-[var(--ink-muted)]">申請編號</dt>
            <dd className="font-num font-semibold text-[var(--ink-primary)]">
              {booking.refNo}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="shrink-0 text-[var(--ink-muted)]">申請人</dt>
            <dd className="font-medium text-[var(--ink-primary)]">{booking.ownerName}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="shrink-0 text-[var(--ink-muted)]">狀態</dt>
            <dd>
              <BookingStatusBadge status={booking.status} />
            </dd>
          </div>

          {booking.type === 'room' ? (
            <>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-[var(--ink-muted)]">教室編號</dt>
                <dd className="font-num font-semibold text-[var(--ink-primary)]">
                  {booking.roomCode}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-[var(--ink-muted)]">日期與時段</dt>
                <dd className="font-num text-right text-[var(--ink-primary)]">
                  {formatDateWithWeekday(booking.date || '')}{' '}
                  {formatHourRange(booking.startHour || 0, booking.endHour || 0)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-[var(--ink-muted)]">使用人數</dt>
                <dd className="font-num text-[var(--ink-primary)]">{booking.headcount} 人</dd>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-[var(--ink-muted)]">器材名稱</dt>
                <dd className="font-semibold text-[var(--ink-primary)]">
                  {equip?.name || booking.equipmentId}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-[var(--ink-muted)]">借用數量</dt>
                <dd className="font-num text-[var(--ink-primary)]">{booking.quantity}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-[var(--ink-muted)]">借用與歸還日期</dt>
                <dd className="font-num text-right text-[var(--ink-primary)]">
                  {formatDateWithWeekday(booking.borrowDate || '')} –{' '}
                  {formatDateWithWeekday(booking.returnDate || '')}
                </dd>
              </div>
            </>
          )}
        </dl>

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={closeSubmitted}
            className="min-h-[44px] cursor-pointer rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-5 text-sm font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]"
          >
            完成
          </button>
          <button
            type="button"
            onClick={() => jumpToBooking(booking.id)}
            className="min-h-[44px] cursor-pointer rounded-[12px] bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
          >
            查看這筆申請
          </button>
        </div>
      </div>
    </div>
  );
}
