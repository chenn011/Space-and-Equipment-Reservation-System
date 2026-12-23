import { useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Info, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FIXED_NOW_LABEL } from '../shared/catalog';
import { TECH_IMAGES } from './MorandiArt';
import { ThemeToggle } from './ThemeToggle';

const TEST_ACCOUNTS = [
  { studentId: '114588011', name: '林知行', desc: '工設系大三，產品組', accent: '#0EA5E9' },
  { studentId: '114588022', name: '陳以安', desc: '工設系大三，家室組', accent: '#8B5CF6' },
];

export function LoginView() {
  const { login, setAdminOpen } = useApp();
  const [studentId, setStudentId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!studentId.trim()) {
      setError('請輸入學號');
      return;
    }
    if (!password) {
      setError('請輸入密碼');
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await login(studentId, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || '學號或密碼不正確，請使用下方的測試帳號');
      setPassword('');
    }
  };

  const fillAccount = (id: string) => {
    setStudentId(id);
    setPassword('demo1234');
    setError(null);
  };

  return (
    <div className="fade-in-soft flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200">
      {/* Top Bar on Login page with brand and light/dark theme switch */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-line)] bg-[var(--bg-header)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-[var(--accent)]" fill="none">
                <rect x="4" y="4" width="7" height="16" rx="1.5" stroke="currentColor" strokeWidth="2" />
                <path d="M14 4H17.5C19.16 4 20.5 5.34 20.5 7V17C20.5 18.66 19.16 20 17.5 20H14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
            <span className="truncate text-sm font-bold text-[var(--ink-primary)] sm:text-base">
              工設系空間與器材借用系統
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              className="flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink-primary)]"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span className="hidden sm:inline">管理後台</span>
            </button>
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <div className="sm:hidden">
              <ThemeToggle compact />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:py-12">
        {/* Left panel: Real-world studio dusk photography with dark gradient scrim for crisp white copy */}
        <section className="flex flex-col lg:col-span-7">
          <div
            style={{ boxShadow: 'var(--shadow-card)' }}
            className="relative overflow-hidden rounded-[16px] border border-[var(--border-line)] bg-[#0F141E]"
          >
            <div className="aspect-[16/10] w-full sm:aspect-[16/11] lg:aspect-[4/3]">
              {!imgFailed ? (
                <img
                  src={TECH_IMAGES.loginStudio}
                  alt="工設系設計教室夜間實景使用畫面"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="tech-grid-surface h-full w-full bg-[#121824]" />
              )}
            </div>
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0F17]/95 via-[#0B0F17]/40 to-[#0B0F17]/15"
              aria-hidden="true"
            />
            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
              <p className="text-xs font-medium tracking-wide text-[#7DD3FC] sm:text-sm">
                研究測試情境時間 · <span className="font-num">{FIXED_NOW_LABEL}</span>
              </p>
              <h1 className="mt-2 text-2xl font-bold leading-snug tracking-tight text-white sm:text-4xl">
                工設系空間與器材借用系統
              </h1>
              <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-[#CBD5E1]">
                提前查閱 8 間教室未來時段與 15 類共用器材庫存，掌握使用注意事項與系辦審核進度。
              </p>
            </div>
          </div>
        </section>

        {/* Right panel: Simulated campus login form */}
        <section className="w-full lg:col-span-5">
          <div
            style={{ boxShadow: 'var(--shadow-card)' }}
            className="mx-auto w-full max-w-md rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-6 sm:p-8"
          >
            <h2 className="text-xl font-bold text-[var(--ink-primary)]">
              登入工設系借用系統
            </h2>

            <div
              role="note"
              className="mt-4 flex items-start gap-2.5 rounded-[12px] border border-[var(--st-warn-border)] bg-[var(--st-warn-bg)] px-3.5 py-3 text-sm leading-relaxed text-[var(--st-warn-fg)]"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                這是研究原型的模擬登入，請使用下方測試帳號，不要輸入真實的校園密碼。
              </span>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="student-id"
                  className="mb-1.5 block text-sm font-medium text-[var(--ink-secondary)]"
                >
                  學號
                </label>
                <input
                  id="student-id"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={studentId}
                  onChange={(e) => {
                    setStudentId(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="請輸入測試學號"
                  className="font-num h-12 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3.5 text-sm text-[var(--ink-primary)] placeholder:font-sans placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-sm font-medium text-[var(--ink-secondary)]"
                >
                  密碼
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="off"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="請輸入測試密碼"
                    className="h-12 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] pr-12 pl-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? '隱藏密碼' : '顯示密碼'}
                    className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[10px] text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[12px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--st-err-fg)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[46px] w-full cursor-pointer rounded-[12px] bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-ink)] transition-colors duration-150 hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {submitting ? '登入中…' : '登入'}
              </button>
            </form>

            {/* Test accounts quick fill */}
            <div className="mt-6 border-t border-[var(--border-line)] pt-5">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                測試帳號（密碼皆為 <span className="font-num text-[var(--ink-secondary)]">demo1234</span>，點一下自動填入）
              </p>
              <div className="mt-3 space-y-2.5">
                {TEST_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.studentId}
                    type="button"
                    onClick={() => fillAccount(acct.studentId)}
                    className="flex min-h-[54px] w-full cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-input)] px-4 py-2.5 text-left transition-colors duration-150 hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)]"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: acct.accent }}
                      />
                      <div>
                        <div className="text-sm font-semibold text-[var(--ink-primary)]">
                          {acct.name}
                          <span className="font-num ml-2 text-xs font-medium text-[var(--ink-muted)]">
                            {acct.studentId}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--ink-muted)]">{acct.desc}</div>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[var(--accent)]">
                      填入
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-line)] bg-[var(--bg-footer)] px-4 py-4 text-center text-xs text-[var(--ink-muted)]">
        研究原型，非正式校務系統 · 本系統僅供使用者測試使用，不連接學校系統
      </footer>
    </div>
  );
}
