import { useEffect, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import {
  addDays,
  diffDays,
  FIXED_NOW_DATE,
  formatDateWithWeekday,
  formatHour,
  formatHourRange,
  formatShortDate,
  getNextSevenDays,
  getWeekdayZh,
  HOURS,
  maxAllowedDate,
  ROOMS,
} from '../shared/catalog';
import type { PublicSlotCell, SlotCellState } from '../types/booking';
import { SlotCellAppearance } from './StatusPill';

export function AvailabilityView() {
  const { openRoomForm, dataVersion } = useApp();

  const [selectedRoom, setSelectedRoom] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>(FIXED_NOW_DATE);
  const [weekStart, setWeekStart] = useState<string>(FIXED_NOW_DATE);

  const [allRoomsData, setAllRoomsData] = useState<{ roomCode: string; cells: PublicSlotCell[] }[]>([]);
  const [singleRoomDays, setSingleRoomDays] = useState<{ date: string; cells: PublicSlotCell[] }[]>([]);
  const [loading, setLoading] = useState(false);

  const [infoCell, setInfoCell] = useState<PublicSlotCell | null>(null);

  const next7 = getNextSevenDays(FIXED_NOW_DATE);
  const weekDays = getNextSevenDays(weekStart);
  const canPrevWeek = diffDays(weekStart, FIXED_NOW_DATE) > 0;
  const canNextWeek = diffDays(addDays(weekStart, 7), maxAllowedDate()) <= 0;

  useEffect(() => {
    let active = true;
    setLoading(true);
    if (selectedRoom === 'all') {
      api.getAllRoomsAvailability(selectedDate).then((res) => {
        if (!active) return;
        setLoading(false);
        if (res.ok) setAllRoomsData(res.data.rooms);
      });
    } else {
      api.getSingleRoomAvailability(selectedRoom, weekStart).then((res) => {
        if (!active) return;
        setLoading(false);
        if (res.ok) setSingleRoomDays(res.data.days);
      });
    }
    return () => {
      active = false;
    };
  }, [selectedRoom, selectedDate, weekStart, dataVersion]);

  const handleCellClick = (cell: PublicSlotCell) => {
    if (cell.state === 'available') {
      openRoomForm({
        roomCode: cell.roomCode,
        date: cell.date,
        startHour: cell.hour,
        endHour: Math.min(22, cell.hour + 1),
      });
      return;
    }
    setInfoCell(cell);
  };

  const legendStates: SlotCellState[] = [
    'available',
    'class',
    'booked',
    'pending',
    'mine',
    'past',
  ];

  return (
    <div className="fade-in-soft space-y-5">
      <div
        style={{ boxShadow: 'var(--shadow-card)' }}
        className="rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-5 sm:p-6"
      >
        <label
          htmlFor="avail-room-select"
          className="block text-base font-bold text-[var(--ink-primary)] sm:text-lg"
        >
          想借哪一間？
        </label>
        <select
          id="avail-room-select"
          value={selectedRoom}
          onChange={(e) => {
            setSelectedRoom(e.target.value);
            setInfoCell(null);
          }}
          className="font-num mt-2 h-14 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-4 text-base font-semibold text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25 sm:text-lg"
        >
          <option value="all">全部教室（比較同一天各教室空檔）</option>
          {ROOMS.map((r) => (
            <option key={r.code} value={r.code}>
              {r.code} {r.name}（{r.floor}）
            </option>
          ))}
        </select>

        <div className="mt-4 border-t border-[var(--border-line)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-[var(--ink-primary)]">選擇借用日期</span>

            {selectedRoom === 'all' ? (
              <label className="relative flex cursor-pointer items-center">
                <CalendarDays
                  className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <input
                  type="date"
                  value={selectedDate}
                  min={FIXED_NOW_DATE}
                  max={maxAllowedDate()}
                  onChange={(e) => {
                    if (e.target.value) setSelectedDate(e.target.value);
                  }}
                  aria-label="選擇借用日期"
                  className="font-num h-11 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] pr-3 pl-9 text-sm font-medium text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!canPrevWeek}
                  onClick={() => {
                    const prev = addDays(weekStart, -7);
                    setWeekStart(diffDays(prev, FIXED_NOW_DATE) < 0 ? FIXED_NOW_DATE : prev);
                  }}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>上一週</span>
                </button>
                <button
                  type="button"
                  disabled={!canNextWeek}
                  onClick={() => setWeekStart(addDays(weekStart, 7))}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>下一週</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {selectedRoom === 'all' && (
            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
              {next7.map((d) => {
                const active = d === selectedDate;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDate(d)}
                    className={`flex min-h-[52px] min-w-[70px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-[12px] border px-2 py-1.5 text-xs transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'border-[var(--border-line)] bg-[var(--bg-input)] text-[var(--ink-secondary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span className={active ? 'opacity-85' : 'text-[var(--ink-muted)]'}>
                      週{getWeekdayZh(d)}
                    </span>
                    <span className="font-num text-sm font-semibold">
                      {formatShortDate(d)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border-line)] pt-3">
            {legendStates.map((st) => {
              const info = SlotCellAppearance(st);
              const Icon = info.icon;
              return (
                <span
                  key={st}
                  className={`inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium ${info.bg} ${info.text}`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{info.label}</span>
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <div
        style={{ boxShadow: 'var(--shadow-card)' }}
        className="overflow-hidden rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)]"
      >
        <div className="max-h-[68vh] overflow-auto">
          {loading ? (
            <div className="p-10 text-center text-sm text-[var(--ink-muted)]">
              載入時段表中…
            </div>
          ) : selectedRoom === 'all' ? (
            <table className="w-full min-w-[760px] border-separate border-spacing-0 text-center">
              <thead>
                <tr>
                  <th className="sticky top-0 left-0 z-30 w-24 border-r border-b border-[var(--border-line)] bg-[var(--bg-sticky)] px-2 py-3 text-xs font-semibold text-[var(--ink-muted)]">
                    時段
                  </th>
                  {ROOMS.map((room) => (
                    <th
                      key={room.code}
                      className="sticky top-0 z-20 min-w-[92px] border-r border-b border-[var(--border-line)] bg-[var(--bg-sticky)] px-2 py-3 last:border-r-0"
                    >
                      <div className="font-num text-lg font-bold leading-none text-[var(--ink-primary)]">
                        {room.code}
                      </div>
                      <div className="mt-1 text-[11px] font-normal text-[var(--ink-muted)]">
                        {room.name}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {HOURS.map((hour) => (
                  <tr key={hour}>
                    <th
                      scope="row"
                      className="font-num sticky left-0 z-10 border-r border-b border-[var(--border-line)] bg-[var(--bg-sticky)] px-2 py-2 text-xs font-semibold text-[var(--ink-secondary)]"
                    >
                      {formatHour(hour)}
                    </th>
                    {ROOMS.map((room) => {
                      const entry = allRoomsData.find((e) => e.roomCode === room.code);
                      const cell = entry?.cells.find((c) => c.hour === hour);
                      if (!cell) {
                        return (
                          <td
                            key={room.code}
                            className="border-r border-b border-[var(--border-line)] p-1 last:border-r-0"
                          />
                        );
                      }
                      const style = SlotCellAppearance(cell.state);
                      const Icon = style.icon;
                      return (
                        <td
                          key={room.code}
                          className="border-r border-b border-[var(--border-line)] p-1 last:border-r-0"
                        >
                          <button
                            type="button"
                            onClick={() => handleCellClick(cell)}
                            className={`flex min-h-[46px] w-full cursor-pointer flex-col items-center justify-center rounded-[8px] px-1 py-1 text-xs font-medium transition-colors ${style.bg} ${style.text}`}
                          >
                            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="mt-0.5 leading-tight">{style.label}</span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[700px] border-separate border-spacing-0 text-center">
              <thead>
                <tr>
                  <th className="sticky top-0 left-0 z-30 w-24 border-r border-b border-[var(--border-line)] bg-[var(--bg-sticky)] px-2 py-3 text-xs font-semibold text-[var(--ink-muted)]">
                    時段
                  </th>
                  {weekDays.map((d) => (
                    <th
                      key={d}
                      className="sticky top-0 z-20 min-w-[94px] border-r border-b border-[var(--border-line)] bg-[var(--bg-sticky)] px-2 py-3 last:border-r-0"
                    >
                      <div className="font-num text-sm font-bold text-[var(--ink-primary)]">
                        {formatShortDate(d)}
                      </div>
                      <div className="mt-0.5 text-[11px] font-normal text-[var(--ink-muted)]">
                        週{getWeekdayZh(d)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {HOURS.map((hour) => (
                  <tr key={hour}>
                    <th
                      scope="row"
                      className="font-num sticky left-0 z-10 border-r border-b border-[var(--border-line)] bg-[var(--bg-sticky)] px-2 py-2 text-xs font-semibold text-[var(--ink-secondary)]"
                    >
                      {formatHour(hour)}
                    </th>
                    {weekDays.map((d) => {
                      const dayEntry = singleRoomDays.find((e) => e.date === d);
                      const cell = dayEntry?.cells.find((c) => c.hour === hour);
                      if (!cell) {
                        return (
                          <td
                            key={d}
                            className="border-r border-b border-[var(--border-line)] p-1 last:border-r-0"
                          />
                        );
                      }
                      const style = SlotCellAppearance(cell.state);
                      const Icon = style.icon;
                      return (
                        <td
                          key={d}
                          className="border-r border-b border-[var(--border-line)] p-1 last:border-r-0"
                        >
                          <button
                            type="button"
                            onClick={() => handleCellClick(cell)}
                            className={`flex min-h-[46px] w-full cursor-pointer flex-col items-center justify-center rounded-[8px] px-1 py-1 text-xs font-medium transition-colors ${style.bg} ${style.text}`}
                          >
                            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="mt-0.5 leading-tight">{style.label}</span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {infoCell && (
        <div
          style={{ backgroundColor: 'var(--overlay-scrim)' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div
            style={{ boxShadow: 'var(--shadow-modal)' }}
            className="fade-in-soft w-full max-w-sm rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-num text-xl font-bold text-[var(--ink-primary)]">
                  {infoCell.roomCode}
                </p>
                <p className="font-num text-xs text-[var(--ink-muted)]">
                  {formatDateWithWeekday(infoCell.date)} ·{' '}
                  {infoCell.startHour !== undefined && infoCell.endHour !== undefined
                    ? formatHourRange(infoCell.startHour, infoCell.endHour)
                    : formatHourRange(infoCell.hour, infoCell.hour + 1)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInfoCell(null)}
                aria-label="關閉"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-input)] px-4 py-3 text-sm">
              <div className="text-xs text-[var(--ink-muted)]">狀態</div>
              <div className="mt-0.5 font-semibold text-[var(--ink-primary)]">
                {SlotCellAppearance(infoCell.state).label}
              </div>
              <div className="mt-2.5 text-xs text-[var(--ink-muted)]">用途</div>
              <div className="mt-0.5 text-[var(--ink-secondary)]">{infoCell.label}</div>
            </div>

            <p className="mt-3 text-xs text-[var(--ink-muted)]">
              為保護個人隱私，本系統不顯示其他申請人的姓名與學號。
            </p>

            <button
              type="button"
              onClick={() => setInfoCell(null)}
              className="mt-4 min-h-[44px] w-full cursor-pointer rounded-[12px] bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
            >
              關閉
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
