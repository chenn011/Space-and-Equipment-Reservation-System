import { Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useApp();

  return (
    <div
      role="group"
      aria-label="切換深色或淺色外觀"
      className="inline-flex shrink-0 items-center rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-input)] p-1"
    >
      <button
        type="button"
        onClick={() => setTheme('light')}
        aria-pressed={theme === 'light'}
        className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-[7px] px-2.5 text-xs font-medium transition-colors ${
          theme === 'light'
            ? 'bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
            : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
        }`}
      >
        <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {!compact && <span>淺色</span>}
      </button>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        aria-pressed={theme === 'dark'}
        className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-[7px] px-2.5 text-xs font-medium transition-colors ${
          theme === 'dark'
            ? 'bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
            : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
        }`}
      >
        <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {!compact && <span>深色</span>}
      </button>
    </div>
  );
}
