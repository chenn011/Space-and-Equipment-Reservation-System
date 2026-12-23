import {
  Ban,
  BookOpen,
  CheckCircle2,
  Clock,
  History,
  KeyRound,
  RotateCcw,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { BookingStatus, SlotCellState } from '../types/booking';

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const map: Record<BookingStatus, { cls: string; icon: typeof Clock }> = {
    審核中: {
      cls: 'border border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] text-[var(--st-warn-fg)]',
      icon: Clock,
    },
    已核准待領取: {
      cls: 'border border-[var(--st-info-border)] bg-[var(--st-info-bg)] text-[var(--st-info-fg)]',
      icon: KeyRound,
    },
    使用中: {
      cls: 'border border-[var(--st-info-border)] bg-[var(--st-info-bg)] text-[var(--st-info-fg)]',
      icon: UserCheck,
    },
    已完成: {
      cls: 'border border-[var(--st-muted-border)] bg-[var(--st-muted-bg)] text-[var(--st-muted-fg)]',
      icon: CheckCircle2,
    },
    已退回: {
      cls: 'border border-[var(--st-err-border)] bg-[var(--st-err-bg)] text-[var(--st-err-fg)]',
      icon: RotateCcw,
    },
    已取消: {
      cls: 'border border-[var(--st-muted-border)] bg-[var(--st-muted-bg)] text-[var(--st-muted-fg)]',
      icon: Ban,
    },
  };
  const { cls, icon: Icon } = map[status];

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium leading-tight ${cls}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function EquipmentStatusBadge({
  status,
}: {
  status: '可借' | '已借完' | '不符資格';
}) {
  const map = {
    可借: {
      cls: 'border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] text-[var(--st-avail-fg)]',
      icon: CheckCircle2,
    },
    已借完: {
      cls: 'border border-[var(--st-muted-border)] bg-[var(--st-muted-bg)] text-[var(--st-muted-fg)]',
      icon: Ban,
    },
    不符資格: {
      cls: 'border border-[var(--st-err-border)] bg-[var(--st-err-bg)] text-[var(--st-err-fg)]',
      icon: XCircle,
    },
  };
  const { cls, icon: Icon } = map[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-[8px] px-2 py-0.5 text-xs font-medium leading-tight ${cls}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function SlotCellAppearance(state: SlotCellState): {
  bg: string;
  text: string;
  label: string;
  icon: typeof Clock;
} {
  switch (state) {
    case 'available':
      return {
        bg: 'border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] hover:bg-[var(--st-avail-hover)]',
        text: 'text-[var(--st-avail-fg)]',
        label: '可借',
        icon: CheckCircle2,
      };
    case 'pending':
      return {
        bg: 'border border-[var(--st-warn-border)] bg-[var(--st-warn-bg)]',
        text: 'text-[var(--st-warn-fg)]',
        label: '審核中',
        icon: Clock,
      };
    case 'booked':
      return {
        bg: 'border border-[var(--st-info-border)] bg-[var(--st-info-bg)]',
        text: 'text-[var(--st-info-fg)]',
        label: '已借出',
        icon: KeyRound,
      };
    case 'class':
      return {
        bg: 'border border-[var(--st-muted-border)] bg-[var(--st-muted-bg)]',
        text: 'text-[var(--st-muted-fg)]',
        label: '課程使用',
        icon: BookOpen,
      };
    case 'mine':
      return {
        bg: 'border border-[var(--st-mine-border)] bg-[var(--st-mine-bg)]',
        text: 'text-[var(--st-mine-fg)]',
        label: '我的預約',
        icon: UserCheck,
      };
    default:
      return {
        bg: 'border border-[var(--st-past-border)] bg-[var(--st-past-bg)]',
        text: 'text-[var(--st-past-fg)]',
        label: '已過時段',
        icon: History,
      };
  }
}
