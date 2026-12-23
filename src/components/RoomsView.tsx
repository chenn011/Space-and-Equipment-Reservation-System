import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Clock, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import {
  FIXED_NOW_DATE,
  formatDateWithWeekday,
  formatHourRange,
  getNextSevenDays,
  ROOM_CATEGORY_LABELS,
  ROOMS,
} from '../shared/catalog';
import type { PublicSlotCell, RoomCategory } from '../types/booking';
import { RoomPhoto } from './MorandiArt';

interface NearestSlotInfo {
  date: string;
  startHour: number;
  endHour: number;
}

export function RoomsView() {
  const {
    user,
    loginGreeting,
    clearGreeting,
    dataVersion,
    openRoomDetail,
    openRoomForm,
    setActiveTab,
  } = useApp();

  const [category, setCategory] = useState<'all' | RoomCategory>('all');
  const [query, setQuery] = useState('');
  const [nearestMap, setNearestMap] = useState<Record<string, NearestSlotInfo | null>>({});

  useEffect(() => {
    if (!loginGreeting) return;
    const t = window.setTimeout(() => clearGreeting(), 8000);
    return () => window.clearTimeout(t);
  }, [loginGreeting, clearGreeting]);

  useEffect(() => {
    let active = true;
    const days = getNextSevenDays(FIXED_NOW_DATE);
    (async () => {
      const results: Record<string, NearestSlotInfo | null> = {};
      for (const r of ROOMS) results[r.code] = null;

      for (const d of days) {
        const res = await api.getAllRoomsAvailability(d);
        if (!active || !res.ok) break;
        for (const entry of res.data.rooms) {
          if (results[entry.roomCode]) continue;
          const cells: PublicSlotCell[] = entry.cells;
          const firstAvailIdx = cells.findIndex((c) => c.state === 'available');
          if (firstAvailIdx !== -1) {
            const start = cells[firstAvailIdx].hour;
            let end = start + 1;
            for (let i = firstAvailIdx + 1; i < cells.length; i++) {
              if (cells[i].state === 'available') end = cells[i].hour + 1;
              else break;
            }
            results[entry.roomCode] = { date: d, startHour: start, endHour: end };
          }
        }
        if (ROOMS.every((r) => results[r.code] !== null)) break;
      }
      if (active) setNearestMap(results);
    })();
    return () => {
      active = false;
    };
  }, [dataVersion]);

  const filteredRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ROOMS.filter((r) => {
      if (category !== 'all' && r.category !== category) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.floor.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const filterKeys: ('all' | RoomCategory)[] = ['all', 'general', 'photo', 'meeting', 'access_card'];

  return (
    <div className="fade-in-soft space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[var(--accent)]">
            {user ? `你好，${user.name}` : '歡迎使用'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
            借教室
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            共 8 間可借空間，建議先開啟「注意事項與可借時段」確認未來 7 天空檔與借用規則。
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('availability')}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 self-start rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)] sm:self-auto"
        >
          <CalendarClock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <span>前往時段查詢</span>
        </button>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="教室類型篩選">
          {filterKeys.map((key) => {
            const active = category === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(key)}
                className={`min-h-[42px] cursor-pointer rounded-[10px] border px-4 text-sm font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
                    : 'border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {ROOM_CATEGORY_LABELS[key]}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-faint)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋教室編號、名稱…"
            className="h-11 w-full rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)] pr-3.5 pl-10 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
          />
        </div>
      </div>

      {/* Room Cards Grid */}
      {filteredRooms.length === 0 ? (
        <div className="rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-6 py-12 text-center">
          <p className="text-base font-semibold text-[var(--ink-primary)]">找不到符合條件的教室</p>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">請調整搜尋關鍵字或切換教室類型。</p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setQuery('');
            }}
            className="mt-4 min-h-[44px] cursor-pointer rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-5 text-sm font-medium text-[var(--ink-primary)] hover:border-[var(--accent)]"
          >
            重設篩選
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredRooms.map((room) => {
            const nearest = nearestMap[room.code];
            return (
              <article
                key={room.code}
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="group flex h-full flex-col overflow-hidden rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--accent)]"
              >
                <div className="relative">
                  <RoomPhoto
                    roomCode={room.code}
                    category={room.category}
                    className="aspect-[16/9] w-full"
                    showCodeOverlay
                  />
                  <span className="font-num absolute right-4 bottom-4 rounded-[8px] border border-white/20 bg-[#0B0F17]/75 px-2.5 py-1 text-xs font-semibold text-[#F1F5F9] backdrop-blur-xs">
                    {room.floor}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--ink-primary)]">
                      {room.name}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--ink-muted)]">{room.pickupMethod}</p>
                  </div>

                  <div className="mt-4 flex items-start gap-2 rounded-[10px] border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] px-3.5 py-2.5 text-sm text-[var(--st-avail-fg)]">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <span className="font-medium">最近可借：</span>
                      {nearest ? (
                        <span className="font-num font-semibold">
                          {formatDateWithWeekday(nearest.date)}{' '}
                          {formatHourRange(nearest.startHour, nearest.endHour)}
                        </span>
                      ) : (
                        <span className="text-[var(--ink-muted)]">查詢中或未來 7 天已滿</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-auto grid grid-cols-1 gap-2.5 pt-4 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => openRoomDetail(room.code)}
                      className="min-h-[44px] cursor-pointer rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)]"
                    >
                      注意事項與可借時段
                    </button>
                    <button
                      type="button"
                      onClick={() => openRoomForm({ roomCode: room.code })}
                      className="min-h-[44px] cursor-pointer rounded-[12px] bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)]"
                    >
                      申請借用
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
