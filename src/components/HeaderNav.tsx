import { useEffect, useRef, useState } from 'react';
import {
  CalendarClock,
  ChevronDown,
  ClipboardList,
  DoorOpen,
  LogOut,
  Package,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { NavTab } from '../types/booking';
import { ThemeToggle } from './ThemeToggle';

export function HeaderNav() {
  const {
    user,
    activeTab,
    setActiveTab,
    logout,
    pendingCount,
    setAiAdvisorOpen,
    setAdminOpen,
  } = useApp();

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  if (!user) return null;

  const navItems: { id: NavTab; label: string; icon: typeof DoorOpen; count?: number }[] = [
    { id: 'rooms', label: '借教室', icon: DoorOpen },
    { id: 'availability', label: '時段查詢', icon: CalendarClock },
    { id: 'equipment', label: '借器材', icon: Package },
    { id: 'requests', label: '我的申請', icon: ClipboardList, count: pendingCount },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-line)] bg-[var(--bg-header)] backdrop-blur-md transition-colors duration-200">
      {/* Row 1: Top Utility Bar (Brand + Theme Switch + User Menu) */}
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 border-b border-[var(--border-line)] px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => setActiveTab('rooms')}
          className="flex min-w-0 shrink cursor-pointer items-center gap-2.5 text-left"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-[var(--accent)]" fill="none">
              <rect x="4" y="4" width="7" height="16" rx="1.5" stroke="currentColor" strokeWidth="2" />
              <path d="M14 4H17.5C19.16 4 20.5 5.34 20.5 7V17C20.5 18.66 19.16 20 17.5 20H14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
          <span className="block truncate text-sm font-bold tracking-tight text-[var(--ink-primary)] sm:text-base lg:text-lg">
            工設系空間與器材借用系統
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {/* Direct Admin Console entry button */}
          <button
            type="button"
            onClick={() => setAdminOpen(true)}
            aria-label="管理後台"
            className="flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-2.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink-primary)] sm:px-3"
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span className="hidden sm:inline">管理後台</span>
          </button>

          {/* Direct Light / Dark Theme Switcher at very top */}
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <div className="sm:hidden">
            <ThemeToggle compact />
          </div>

          {/* User Dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              className="flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--ink-primary)] transition-colors hover:border-[var(--border-hover)] sm:px-3.5"
            >
              <span className="font-semibold">{user.name}</span>
              <span className="hidden text-xs text-[var(--ink-muted)] sm:inline">{user.track}</span>
              <ChevronDown className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
            </button>

            {userMenuOpen && (
              <div
                style={{ boxShadow: 'var(--shadow-toast)' }}
                className="fade-in-soft absolute right-0 mt-2 w-52 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2"
              >
                <div className="border-b border-[var(--border-line)] px-3 py-2 text-xs text-[var(--ink-muted)]">
                  <div className="font-semibold text-[var(--ink-primary)]">{user.name}</div>
                  <div className="font-num mt-0.5">
                    {user.studentId} · {user.yearText} · {user.track}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    void logout();
                  }}
                  className="mt-1 flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-[10px] px-3 text-sm font-medium text-[var(--st-err-fg)] hover:bg-[var(--st-err-bg)]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>登出</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Always-visible Service Selector Bar at the very top of the page */}
      <nav
        aria-label="選擇服務"
        className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8"
      >
        <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto sm:gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3.5 text-sm font-medium transition-colors duration-150 sm:px-4 ${
                  active
                    ? 'bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`font-num inline-flex min-w-[20px] items-center justify-center rounded-[6px] px-1.5 py-0.5 text-xs font-semibold leading-none ${
                      active
                        ? 'bg-black/20 text-white'
                        : 'border border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] text-[var(--st-warn-fg)]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setAiAdvisorOpen(true)}
            className="flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] px-3.5 text-sm font-medium text-[var(--accent-soft-ink)] transition-colors duration-150 hover:border-[var(--accent)] hover:bg-[var(--accent-soft-hover)] sm:ml-auto sm:px-4"
          >
            <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span>AI 借用顧問</span>
          </button>
        </div>
      </nav>
    </header>
  );
}
