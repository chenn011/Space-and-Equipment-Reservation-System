import { useEffect, useState } from 'react';
import { CalendarDays, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import {
  FIXED_NOW_DATE,
  formatDateWithWeekday,
  formatHourRange,
  formatShortDate,
  getNextSevenDays,
  getWeekdayZh,
  maxAllowedDate,
  ROOM_RULES,
  ROOMS,
} from '../shared/catalog';
import type { PublicSlotCell } from '../types/booking';
import { RoomPhoto } from './MorandiArt';
import { SlotCellAppearance } from './StatusPill';

export function RoomDetailModal() {
  const { detailRoomCode, closeRoomDetail, openRoomForm, dataVersion } = useApp();
  const [selectedDate, setSelectedDate] = useState<string>(FIXED_NOW_DATE);
  const [cells, setCells] = useState<PublicSlotCell[]>([]);
  const [loading, setLoading] = useState(false);

  const room = ROOMS.find((r) => r.code === detailRoomCode) || null;
  const next7 = getNextSevenDays(FIXED_NOW_DATE);

  useEffect(() => {
    if (!room) return;
    let active = true;
    setLoading(true);
    api.getSingleRoomAvailability(room.code, selectedDate).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.ok && res.data.days?.[0]) {
        setCells(res.data.days[0].cells);
      }
    });
    return () => {
      active = false;
    };
  }, [room, selectedDate, dataVersion]);

  if (!room) return null;

  return (
    <div
      style={{ backgroundColor: 'var(--overlay-scrim)' }}
      className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-detail-title"
    >
      <div
        style={{ boxShadow: 'var(--shadow-modal)' }}
        className="fade-in-soft flex h-full w-full flex-col overflow-hidden bg-[var(--bg-surface)] sm:h-auto sm:max-h-[90vh] sm:max-w-2xl sm:rounded-[16px] sm:border sm:border-[var(--border-strong)]"
      >
        {/* Compact real-photo header with dark scrim */}
        <div className="relative h-28 shrink-0 border-b border-[var(--border-line)] sm:h-32">
          <RoomPhoto
            roomCode={room.code}
            category={room.category}
            className="h-full w-full"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0F17]/95 via-[#0B0F17]/70 to-[#0B0F17]/40" />
          <div className="absolute inset-0 flex items-center justify-between gap-4 px-5 sm:px-6">
            <div>
              <div className="flex items-baseline gap-2.5">
                <h2
                  id="room-detail-title"
                  className="font-num text-3xl font-bold leading-none text-white sm:text-4xl"
                >
                  {room.code}
                </h2>
                <span className="text-base font-semibold text-[#F1F5F9]">
                  {room.name}
                </span>
                <span className="font-num text-sm text-[#CBD5E1]">{room.floor}</span>
              </div>
              <p className="mt-1.5 text-xs text-[#CBD5E1]">{room.pickupMethod}</p>
            </div>
            <button
              type="button"
              onClick={closeRoomDetail}
              aria-label="關閉教室詳情"
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-white/20 bg-[#0B0F17]/60 text-white backdrop-blur-xs hover:bg-[#0B0F17]/90"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          <section className="rounded-[12px] border border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] p-4 text-[var(--st-warn-fg)]">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h3>借用前請注意</h3>
            </div>
            <ul className="mt-2.5 space-y-1.5 pl-5 text-sm leading-relaxed text-[var(--st-warn-body)]">
              {ROOM_RULES.map((rule, idx) => (
                <li key={idx} className="list-disc">
                  {rule.prefix}
                  <strong className="font-bold text-[var(--ink-primary)]">{rule.bold}</strong>
                  {rule.suffix}
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[var(--ink-primary)]">
                這間教室的可借時段
              </h3>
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
                  aria-label="選擇日期"
                  className="font-num h-11 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] pr-3 pl-9 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
            </div>

            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {next7.map((d) => {
                const active = d === selectedDate;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDate(d)}
                    className={`flex min-h-[54px] min-w-[70px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-[12px] border px-2 py-1.5 text-center transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'border-[var(--border-line)] bg-[var(--bg-input)] text-[var(--ink-secondary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span className={`text-xs ${active ? 'opacity-85' : 'text-[var(--ink-muted)]'}`}>
                      週{getWeekdayZh(d)}
                    </span>
                    <span className="font-num text-sm font-semibold">
                      {formatShortDate(d)}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-[var(--ink-muted)]">
              目前檢視：<span className="font-num font-medium text-[var(--ink-primary)]">{formatDateWithWeekday(selectedDate)}</span>（點選「可借」時段即可直接帶入申請表單）
            </p>

            {loading ? (
              <div className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] p-6 text-center text-sm text-[var(--ink-muted)]">
                載入時段中…
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {cells.map((cell) => {
                  const style = SlotCellAppearance(cell.state);
                  const Icon = style.icon;
                  const canBook = cell.state === 'available';
                  return (
                    <button
                      key={cell.hour}
                      type="button"
                      disabled={!canBook}
                      onClick={() => {
                        openRoomForm({
                          roomCode: room.code,
                          date: selectedDate,
                          startHour: cell.hour,
                          endHour: Math.min(22, cell.hour + 1),
                        });
                      }}
                      className={`flex min-h-[58px] flex-col items-start justify-center rounded-[12px] px-3 py-2 text-left transition-colors ${style.bg} ${style.text} ${
                        canBook ? 'cursor-pointer' : 'cursor-not-allowed'
                      }`}
                    >
                      <span className="font-num text-sm font-semibold">
                        {formatHourRange(cell.hour, cell.hour + 1)}
                      </span>
                      <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium">
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{style.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="border-t border-[var(--border-line)] bg-[var(--bg-sticky)] px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => openRoomForm({ roomCode: room.code })}
            className="min-h-[46px] w-full cursor-pointer rounded-[12px] bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            申請借用這間
          </button>
        </div>
      </div>
    </div>
  );
}
