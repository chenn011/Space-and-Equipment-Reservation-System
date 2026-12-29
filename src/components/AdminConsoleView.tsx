import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Building2,
  Check,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Lock,
  LogOut,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Timer,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import {
  EQUIPMENT_LIST,
  FIXED_NOW_LABEL,
  formatDateWithWeekday,
  formatHourRange,
  ROOMS,
} from '../shared/catalog';
import type {
  AdminAuthStatus,
  AdminBookingFilter,
  AdminOverviewResponse,
  BookingRecord,
  BookingStatus,
} from '../types/booking';
import { AdminUsabilityTab } from './AdminUsabilityTab';
import { BookingStatusBadge } from './StatusPill';
import { ThemeToggle } from './ThemeToggle';

const STATUS_TABS: ('all' | BookingStatus)[] = [
  'all',
  '審核中',
  '已核准待領取',
  '使用中',
  '已完成',
  '已退回',
  '已取消',
];

const INITIAL_FILTER: AdminBookingFilter = {
  type: 'all',
  status: 'all',
  q: '',
  dateFrom: '',
  dateTo: '',
  includeSeeded: true,
};

function getTargetDisplay(b: BookingRecord): { primary: string; secondary: string } {
  if (b.type === 'room') {
    const room = ROOMS.find((r) => r.code === b.roomCode);
    const time =
      b.startHour !== undefined && b.endHour !== undefined
        ? formatHourRange(b.startHour, b.endHour)
        : '';
    return {
      primary: room ? `${room.code} ${room.name}` : b.roomCode || '教室',
      secondary: `${b.date ? formatDateWithWeekday(b.date) : ''} ${time}`.trim(),
    };
  }
  const equip = EQUIPMENT_LIST.find((e) => e.id === b.equipmentId);
  return {
    primary: `${equip?.name || b.equipmentId || '器材'} × ${b.quantity ?? 1}`,
    secondary:
      b.borrowDate && b.returnDate
        ? b.borrowDate === b.returnDate
          ? formatDateWithWeekday(b.borrowDate)
          : `${formatDateWithWeekday(b.borrowDate)} – ${formatDateWithWeekday(b.returnDate)}`
        : '',
  };
}

function bookingSummaryText(b: BookingRecord): string {
  const target = getTargetDisplay(b);
  const purpose = b.type === 'room' ? b.projectTitle || b.purposeCategory || '' : b.purposeText || '';
  return `${b.refNo}｜${b.ownerName}（${b.ownerId}）｜${target.primary} ${target.secondary}｜${purpose}`;
}

export function AdminConsoleView({ onClose }: { onClose: () => void }) {
  const { showToast, bumpDataVersion } = useApp();

  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [adminTab, setAdminTab] = useState<'bookings' | 'usability'>('bookings');

  // Setup / Login form state
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard state
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [filter, setFilter] = useState<AdminBookingFilter>(INITIAL_FILTER);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [exportingScope, setExportingScope] = useState<'filtered' | 'all' | null>(null);

  // Modals
  const [detailTarget, setDetailTarget] = useState<BookingRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<BookingRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectKeyword, setRejectKeyword] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [draftingReason, setDraftingReason] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    setOverviewError(null);
    const res = await api.adminOverview();
    setLoadingOverview(false);
    if (res.status === 401) {
      setAuthStatus((prev) =>
        prev ? { ...prev, authenticated: false } : { authenticated: false, configured: true, source: 'claimed' }
      );
      setOverview(null);
      return;
    }
    if (!res.ok) {
      setOverviewError(res.data.error || '無法載入後台資料，請稍後再試。');
      return;
    }
    setOverview(res.data);
  }, []);

  const checkAuth = useCallback(async () => {
    setAuthLoading(true);
    const res = await api.adminAuthStatus();
    setAuthLoading(false);
    if (res.ok) {
      setAuthStatus(res.data);
      if (res.data.authenticated) {
        void loadOverview();
      }
    } else {
      setAuthStatus({ authenticated: false, configured: false, source: 'unconfigured' });
    }
  }, [loadOverview]);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    if (passcode.trim().length < 6) {
      setAuthError('管理員通行碼長度至少需 6 個字元。');
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError('兩次輸入的通行碼不一致。');
      return;
    }
    setAuthSubmitting(true);
    setAuthError(null);
    const res = await api.adminSetup(passcode);
    setAuthSubmitting(false);
    if (!res.ok) {
      setAuthError(res.data.error || '初始化失敗，請稍後再試。');
      return;
    }
    setPasscode('');
    setConfirmPasscode('');
    setAuthStatus({
      authenticated: true,
      configured: true,
      source: res.data.source || 'claimed',
    });
    showToast('已建立管理員通行碼並進入後台');
    void loadOverview();
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setAuthError('請輸入管理員通行碼。');
      return;
    }
    setAuthSubmitting(true);
    setAuthError(null);
    const res = await api.adminLogin(passcode);
    setAuthSubmitting(false);
    if (!res.ok) {
      setAuthError(res.data.error || '管理員通行碼不正確。');
      setPasscode('');
      return;
    }
    setPasscode('');
    setAuthStatus({
      authenticated: true,
      configured: true,
      source: res.data.source || 'claimed',
    });
    showToast('已登入管理後台');
    void loadOverview();
  };

  const handleLogoutAdmin = async () => {
    await api.adminLogout();
    setOverview(null);
    setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : null));
    setPasscode('');
    setAuthError(null);
    showToast('已登出管理後台');
  };

  const handleReviewAction = async (
    b: BookingRecord,
    action: 'approve' | 'pickup' | 'return',
    label: string
  ) => {
    setBusyId(b.id);
    const res = await api.adminReviewBooking(b.id, action);
    setBusyId(null);
    if (!res.ok) {
      showToast(res.data.error || '操作失敗');
      return;
    }
    showToast(`${b.refNo} ${label}`);
    bumpDataVersion();
    void loadOverview();
  };

  const handleCancelBooking = async (b: BookingRecord) => {
    setBusyId(b.id);
    const res = await api.adminCancelBooking(b.id);
    setBusyId(null);
    if (!res.ok) {
      showToast(res.data.error || '取消失敗');
      return;
    }
    showToast(`已取消 ${b.refNo} 並釋出時段／庫存`);
    bumpDataVersion();
    void loadOverview();
  };

  const openRejectModal = (b: BookingRecord) => {
    setRejectTarget(b);
    setRejectReason('');
    setRejectKeyword('');
    setRejectError(null);
  };

  const handleAiDraftReject = async () => {
    if (!rejectTarget) return;
    setDraftingReason(true);
    setRejectError(null);
    const res = await api.aiDraftRejection(
      bookingSummaryText(rejectTarget),
      rejectKeyword.trim() || '資料不完整或與課程／其他申請衝突'
    );
    setDraftingReason(false);
    if (!res.ok || !res.data.reason) {
      setRejectError(res.data.error || 'AI 暫時無法產生退回說明，請手動填寫。');
      return;
    }
    setRejectReason(res.data.reason);
  };

  const handleConfirmReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setRejectError('請填寫退回原因。');
      return;
    }
    setBusyId(rejectTarget.id);
    const res = await api.adminReviewBooking(rejectTarget.id, 'reject', rejectReason.trim());
    setBusyId(null);
    if (!res.ok) {
      setRejectError(res.data.error || '退回失敗');
      return;
    }
    showToast(`已退回 ${rejectTarget.refNo}`);
    setRejectTarget(null);
    bumpDataVersion();
    void loadOverview();
  };

  const handleExportCsv = async (scope: 'filtered' | 'all') => {
    setExportingScope(scope);
    try {
      const url = api.adminExportCsvUrl(filter, scope);
      const res = await fetch(url, {
        method: 'GET',
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : null));
        showToast('管理員登入已逾時，請重新登入後再匯出。');
        return;
      }
      if (!res.ok) {
        showToast('匯出失敗，請稍後再試。');
        return;
      }
      const blob = await res.blob();
      const cd = res.headers.get('content-disposition') || '';
      const match = cd.match(/filename="?([^"]+)"?/i);
      const filename = match?.[1] || `id-booking-records-${scope}.csv`;
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      showToast(scope === 'all' ? '已匯出全部登記資料 CSV' : '已匯出目前篩選結果 CSV');
    } catch {
      showToast('匯出過程發生錯誤，請稍後再試。');
    } finally {
      setExportingScope(null);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    const res = await api.adminResetDemo();
    setResetting(false);
    setResetConfirmOpen(false);
    if (!res.ok) {
      showToast(res.data.error || '重置失敗');
      return;
    }
    showToast('已重置示範借用資料（保留管理員通行碼）');
    bumpDataVersion();
    void loadOverview();
  };

  const filteredBookings = useMemo(() => {
    const list = overview?.bookings ?? [];
    const q = (filter.q || '').trim().toLowerCase();
    return list.filter((b) => {
      if (filter.includeSeeded === false && b.isHiddenOther) return false;
      if (filter.type && filter.type !== 'all' && b.type !== filter.type) return false;
      if (filter.status && filter.status !== 'all' && b.status !== filter.status) return false;
      const startDate = b.type === 'room' ? b.date || '' : b.borrowDate || '';
      const endDate = b.type === 'room' ? b.date || '' : b.returnDate || startDate;
      if (filter.dateFrom && endDate && endDate < filter.dateFrom) return false;
      if (filter.dateTo && startDate && startDate > filter.dateTo) return false;
      if (q) {
        const target = getTargetDisplay(b);
        const hay = [
          b.refNo,
          b.ownerName,
          b.ownerId,
          target.primary,
          target.secondary,
          b.projectTitle || '',
          b.purposeCategory || '',
          b.purposeText || '',
          b.advisor || '',
          b.notes || '',
          b.rejectReason || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview, filter]);

  const hasActiveFilter =
    filter.type !== 'all' ||
    filter.status !== 'all' ||
    Boolean(filter.q?.trim()) ||
    Boolean(filter.dateFrom) ||
    Boolean(filter.dateTo) ||
    filter.includeSeeded === false;

  return (
    <div className="fade-in-soft flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-line)] bg-[var(--bg-header)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--ink-primary)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">返回前台</span>
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] text-[var(--accent)]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="truncate text-sm font-bold text-[var(--ink-primary)] sm:text-base">
                管理後台
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <div className="sm:hidden">
              <ThemeToggle compact />
            </div>
            {authStatus?.authenticated && (
              <button
                type="button"
                onClick={() => void handleLogoutAdmin()}
                className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--st-err-fg)] transition-colors hover:bg-[var(--st-err-bg)]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">登出後台</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {authLoading ? (
          <div className="flex min-h-[40vh] items-center justify-center text-sm text-[var(--ink-muted)]">
            驗證管理後台狀態中…
          </div>
        ) : !authStatus?.configured ? (
          /* First-run Admin Passcode Setup */
          <section className="mx-auto mt-6 max-w-md">
            <div
              style={{ boxShadow: 'var(--shadow-card)' }}
              className="rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-6 sm:p-8"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] text-[var(--accent)]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="mt-4 text-xl font-bold text-[var(--ink-primary)]">
                初始化管理後台通行碼
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                首次啟用管理後台，請先設定一組管理員通行碼（至少 6 個字元）。設定完成後，日後檢視全部租借狀況、執行審核與匯出登記資料皆須輸入此通行碼。
              </p>

              <div className="mt-4 rounded-[12px] border border-[var(--st-info-border)] bg-[var(--st-info-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--st-info-fg)]">
                若部署環境已於 Settings &gt; Secrets 設定 <span className="font-num font-semibold">ADMIN_PASSCODE</span>，系統將優先使用環境變數通行碼。
              </div>

              <form onSubmit={handleSetup} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="admin-setup-pass" className="mb-1.5 block text-sm font-medium text-[var(--ink-secondary)]">
                    設定管理員通行碼
                  </label>
                  <div className="relative">
                    <input
                      id="admin-setup-pass"
                      type={showPasscode ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={passcode}
                      onChange={(e) => {
                        setPasscode(e.target.value);
                        if (authError) setAuthError(null);
                      }}
                      placeholder="請輸入至少 6 個字元"
                      className="h-12 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] pr-12 pl-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode((p) => !p)}
                      aria-label={showPasscode ? '隱藏通行碼' : '顯示通行碼'}
                      className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[10px] text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
                    >
                      {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-setup-confirm" className="mb-1.5 block text-sm font-medium text-[var(--ink-secondary)]">
                    再次確認通行碼
                  </label>
                  <input
                    id="admin-setup-confirm"
                    type={showPasscode ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPasscode}
                    onChange={(e) => {
                      setConfirmPasscode(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                    placeholder="請再輸入一次通行碼"
                    className="h-12 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
                  />
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[12px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--st-err-fg)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{authError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="min-h-[46px] w-full cursor-pointer rounded-[12px] bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  {authSubmitting ? '設定中…' : '建立通行碼並進入後台'}
                </button>
              </form>
            </div>
          </section>
        ) : !authStatus.authenticated ? (
          /* Admin Passcode Login */
          <section className="mx-auto mt-6 max-w-md">
            <div
              style={{ boxShadow: 'var(--shadow-card)' }}
              className="rounded-[16px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-6 sm:p-8"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] text-[var(--accent)]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="mt-4 text-xl font-bold text-[var(--ink-primary)]">
                登入管理後台
              </h1>
              <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                請輸入管理員通行碼以檢視全部前台租借紀錄、審核申請及匯出登記資料。
              </p>

              <form onSubmit={handleLogin} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="admin-login-pass" className="mb-1.5 block text-sm font-medium text-[var(--ink-secondary)]">
                    管理員通行碼
                  </label>
                  <div className="relative">
                    <input
                      id="admin-login-pass"
                      type={showPasscode ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={passcode}
                      onChange={(e) => {
                        setPasscode(e.target.value);
                        if (authError) setAuthError(null);
                      }}
                      placeholder="請輸入管理員通行碼"
                      className="h-12 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-input)] pr-12 pl-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode((p) => !p)}
                      aria-label={showPasscode ? '隱藏通行碼' : '顯示通行碼'}
                      className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[10px] text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
                    >
                      {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[12px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--st-err-fg)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{authError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="min-h-[46px] w-full cursor-pointer rounded-[12px] bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  {authSubmitting ? '驗證中…' : '驗證並進入管理後台'}
                </button>
              </form>
            </div>
          </section>
        ) : (
          /* Authenticated Dashboard */
          <div className="space-y-6">
            {/* Admin Workspace Mode Tabs */}
            <nav
              aria-label="管理後台功能分頁"
              className="flex flex-wrap items-center gap-2 border-b border-[var(--border-line)] pb-3"
            >
              <button
                type="button"
                onClick={() => setAdminTab('bookings')}
                className={`flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[10px] border px-4 text-sm font-semibold transition-colors ${
                  adminTab === 'bookings'
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>前台租借管理</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('usability')}
                className={`flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[10px] border px-4 text-sm font-semibold transition-colors ${
                  adminTab === 'usability'
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'border-[var(--border-line)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Timer className="h-4 w-4" aria-hidden="true" />
                <span>使用性測試計時</span>
              </button>
            </nav>

            {adminTab === 'usability' ? (
              <AdminUsabilityTab
                showToast={showToast}
                onUnauthorized={() =>
                  setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : prev))
                }
              />
            ) : (
              <>
            {/* Heading & Global Actions */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                  前台租借總覽與登記匯出
                </h1>
                <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
                  統一檢視所有教室與器材申請狀態、執行核准／退回／領取／歸還，並匯出 Excel 可讀取之 CSV 登記報表 · 基準時間{' '}
                  <span className="font-num text-[var(--ink-secondary)]">{FIXED_NOW_LABEL}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={exportingScope !== null}
                  onClick={() => void handleExportCsv('filtered')}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{exportingScope === 'filtered' ? '匯出中…' : '匯出篩選 CSV'}</span>
                </button>
                <button
                  type="button"
                  disabled={exportingScope !== null}
                  onClick={() => void handleExportCsv('all')}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)] disabled:opacity-60"
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{exportingScope === 'all' ? '匯出中…' : '匯出全部 CSV'}</span>
                </button>
                <button
                  type="button"
                  disabled={loadingOverview}
                  onClick={() => void loadOverview()}
                  className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--ink-primary)] disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingOverview ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>重新整理</span>
                </button>
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(true)}
                  className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--st-warn-fg)] transition-colors hover:bg-[var(--st-warn-bg)]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>重置示範資料</span>
                </button>
              </div>
            </div>

            {overviewError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-[12px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-4 py-3 text-sm text-[var(--st-err-fg)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{overviewError}</span>
              </div>
            )}

            {/* KPI Summary Row */}
            {overview && (
              <section
                aria-label="租借統計指標"
                className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
              >
                {[
                  {
                    label: '總登記筆數',
                    value: overview.summary.totalBookings,
                    sub: `教室 ${overview.summary.roomBookingsCount} · 器材 ${overview.summary.equipmentBookingsCount}`,
                    status: 'all' as const,
                    tone: 'text-[var(--ink-primary)]',
                  },
                  {
                    label: '待審核',
                    value: overview.summary.pendingCount,
                    sub: '需系辦確認',
                    status: '審核中' as const,
                    tone: 'text-[var(--st-warn-fg)]',
                  },
                  {
                    label: '已核准待領取',
                    value: overview.summary.approvedCount,
                    sub: '等候領取鑰匙/器材',
                    status: '已核准待領取' as const,
                    tone: 'text-[var(--st-info-fg)]',
                  },
                  {
                    label: '使用中',
                    value: overview.summary.inUseCount,
                    sub: '現場借用中',
                    status: '使用中' as const,
                    tone: 'text-[var(--st-avail-fg)]',
                  },
                  {
                    label: '已完成',
                    value: overview.summary.completedCount,
                    sub: '已歸還結案',
                    status: '已完成' as const,
                    tone: 'text-[var(--ink-secondary)]',
                  },
                  {
                    label: '已退回 / 取消',
                    value: overview.summary.returnedCount + overview.summary.cancelledCount,
                    sub: `退回 ${overview.summary.returnedCount} · 取消 ${overview.summary.cancelledCount}`,
                    status: '已退回' as const,
                    tone: 'text-[var(--st-err-fg)]',
                  },
                ].map((kpi) => {
                  const active = filter.status === kpi.status && kpi.status !== 'all';
                  return (
                    <button
                      key={kpi.label}
                      type="button"
                      onClick={() => setFilter((prev) => ({ ...prev, status: kpi.status }))}
                      style={{ boxShadow: 'var(--shadow-card)' }}
                      className={`cursor-pointer rounded-[12px] border p-4 text-left transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft-bg)]'
                          : 'border-[var(--border-line)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)]'
                      }`}
                    >
                      <div className="text-xs font-medium text-[var(--ink-muted)]">{kpi.label}</div>
                      <div className={`font-num mt-1.5 text-3xl font-bold tabular-nums ${kpi.tone}`}>
                        {kpi.value}
                      </div>
                      <div className="mt-1 truncate text-xs text-[var(--ink-faint)]">{kpi.sub}</div>
                    </button>
                  );
                })}
              </section>
            )}

            {/* Live Snapshot Row: Rooms Today & Equipment Inventory */}
            {overview && (
              <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Rooms snapshot */}
                <div
                  style={{ boxShadow: 'var(--shadow-card)' }}
                  className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-5 lg:col-span-6"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--border-line)] pb-3">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                      <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                        教室當日狀態（2026-12-01）
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[var(--ink-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-[2px] bg-[var(--st-muted-fg)]/60" />
                        課程
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-[2px] bg-[var(--st-info-fg)]" />
                        已借
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-[2px] bg-[var(--st-warn-fg)]" />
                        審核
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-[2px] bg-[var(--st-avail-fg)]" />
                        可借
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {overview.roomUtilizationToday.map((r) => {
                      const total = Math.max(1, r.classHours + r.bookedHours + r.pendingHours + r.availableHours);
                      return (
                        <div key={r.roomCode} className="grid grid-cols-[72px_1fr_auto] items-center gap-3 text-xs">
                          <div className="min-w-0">
                            <div className="font-num font-bold text-[var(--ink-primary)]">{r.roomCode}</div>
                            <div className="truncate text-[11px] text-[var(--ink-muted)]">{r.name}</div>
                          </div>
                          <div className="flex h-3 overflow-hidden rounded-[4px] bg-[var(--bg-elevated)]">
                            {r.classHours > 0 && (
                              <div
                                title={`課程使用 ${r.classHours} 小時`}
                                style={{ width: `${(r.classHours / total) * 100}%` }}
                                className="bg-[var(--st-muted-fg)]/55"
                              />
                            )}
                            {r.bookedHours > 0 && (
                              <div
                                title={`已借出 ${r.bookedHours} 小時`}
                                style={{ width: `${(r.bookedHours / total) * 100}%` }}
                                className="bg-[var(--st-info-fg)]"
                              />
                            )}
                            {r.pendingHours > 0 && (
                              <div
                                title={`審核中 ${r.pendingHours} 小時`}
                                style={{ width: `${(r.pendingHours / total) * 100}%` }}
                                className="bg-[var(--st-warn-fg)]"
                              />
                            )}
                            {r.availableHours > 0 && (
                              <div
                                title={`剩餘可借 ${r.availableHours} 小時`}
                                style={{ width: `${(r.availableHours / total) * 100}%` }}
                                className="bg-[var(--st-avail-fg)]/75"
                              />
                            )}
                          </div>
                          <span className="font-num w-14 text-right tabular-nums text-[var(--ink-secondary)]">
                            可借 {r.availableHours}h
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Equipment snapshot */}
                <div
                  style={{ boxShadow: 'var(--shadow-card)' }}
                  className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-5 lg:col-span-6"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--border-line)] pb-3">
                    <div className="flex items-center gap-2">
                      <Package className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                      <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                        共用器材庫存概況（15 類）
                      </h2>
                    </div>
                    <span className="text-[11px] text-[var(--ink-muted)]">含審核中與已核准佔用</span>
                  </div>

                  <div className="mt-3 max-h-[256px] overflow-y-auto pr-1">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-[var(--bg-surface)] text-[var(--ink-muted)]">
                        <tr className="border-b border-[var(--border-line)]">
                          <th className="py-1.5 font-medium">器材名稱</th>
                          <th className="py-1.5 font-medium">限制</th>
                          <th className="py-1.5 text-right font-medium">佔用 / 總數</th>
                          <th className="py-1.5 text-right font-medium">剩餘</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-line)]">
                        {overview.equipmentSnapshot.map((eq) => (
                          <tr key={eq.id}>
                            <td className="py-2 font-medium text-[var(--ink-primary)]">{eq.name}</td>
                            <td className="py-2 text-[var(--ink-muted)]">
                              {eq.restrictionLabel === '無限制' ? '—' : eq.restrictionLabel}
                            </td>
                            <td className="font-num py-2 text-right tabular-nums text-[var(--ink-secondary)]">
                              {eq.activeBorrowed} / {eq.totalStock}
                            </td>
                            <td
                              className={`font-num py-2 text-right font-semibold tabular-nums ${
                                eq.remaining === 0
                                  ? 'text-[var(--st-err-fg)]'
                                  : 'text-[var(--st-avail-fg)]'
                              }`}
                            >
                              {eq.remaining}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* All Bookings Filter & Table */}
            <section
              style={{ boxShadow: 'var(--shadow-card)' }}
              className="rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)]"
            >
              {/* Filter Bar */}
              <div className="space-y-3 border-b border-[var(--border-line)] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--ink-primary)]">
                    登記資料總表
                    <span className="font-num ml-2 text-sm font-medium text-[var(--ink-muted)]">
                      顯示 {filteredBookings.length} / {overview?.bookings.length ?? 0} 筆
                    </span>
                  </h2>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-secondary)]">
                    <input
                      type="checkbox"
                      checked={filter.includeSeeded !== false}
                      onChange={(e) =>
                        setFilter((prev) => ({ ...prev, includeSeeded: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    <span>包含示範他人紀錄</span>
                  </label>
                </div>

                {/* Status filter tabs */}
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {STATUS_TABS.map((st) => {
                    const active = filter.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setFilter((prev) => ({ ...prev, status: st }))}
                        className={`min-h-[36px] shrink-0 cursor-pointer rounded-[8px] px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
                            : 'border border-[var(--border-line)] bg-[var(--bg-input)] text-[var(--ink-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {st === 'all' ? '全部狀態' : st}
                      </button>
                    );
                  })}
                </div>

                {/* Search + type + date range */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
                  <div className="relative lg:col-span-5">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-faint)]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={filter.q || ''}
                      onChange={(e) => setFilter((prev) => ({ ...prev, q: e.target.value }))}
                      placeholder="搜尋編號、姓名、學號、教室/器材或用途…"
                      className="h-10 w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-input)] pr-3 pl-9 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
                    />
                  </div>
                  <select
                    aria-label="篩選類型"
                    value={filter.type || 'all'}
                    onChange={(e) =>
                      setFilter((prev) => ({
                        ...prev,
                        type: e.target.value as 'all' | 'room' | 'equipment',
                      }))
                    }
                    className="h-10 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none lg:col-span-2"
                  >
                    <option value="all">全部類別</option>
                    <option value="room">教室借用</option>
                    <option value="equipment">器材借用</option>
                  </select>
                  <input
                    type="date"
                    aria-label="起始日期"
                    value={filter.dateFrom || ''}
                    onChange={(e) => setFilter((prev) => ({ ...prev, dateFrom: e.target.value }))}
                    className="font-num h-10 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none lg:col-span-2"
                  />
                  <input
                    type="date"
                    aria-label="結束日期"
                    value={filter.dateTo || ''}
                    onChange={(e) => setFilter((prev) => ({ ...prev, dateTo: e.target.value }))}
                    className="font-num h-10 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none lg:col-span-2"
                  />
                  <button
                    type="button"
                    disabled={!hasActiveFilter}
                    onClick={() => setFilter(INITIAL_FILTER)}
                    className="h-10 cursor-pointer rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-input)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-45 lg:col-span-1"
                  >
                    清除
                  </button>
                </div>
              </div>

              {/* Content */}
              {loadingOverview && !overview ? (
                <div className="p-10 text-center text-sm text-[var(--ink-muted)]">載入登記資料中…</div>
              ) : filteredBookings.length === 0 ? (
                <div className="p-10 text-center text-sm text-[var(--ink-muted)]">
                  目前篩選條件下沒有符合的租借紀錄。
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[920px] text-left text-sm">
                      <thead className="border-b border-[var(--border-line)] bg-[var(--bg-elevated)]/60 text-xs font-semibold text-[var(--ink-muted)]">
                        <tr>
                          <th className="px-4 py-3">申請編號</th>
                          <th className="px-3 py-3">狀態</th>
                          <th className="px-3 py-3">申請人</th>
                          <th className="px-3 py-3">借用項目與時間</th>
                          <th className="px-3 py-3">用途 / 備註</th>
                          <th className="px-4 py-3 text-right">操作</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-line)]">
                        {filteredBookings.map((b) => {
                          const target = getTargetDisplay(b);
                          const isBusy = busyId === b.id;
                          return (
                            <tr
                              key={b.id}
                              className="align-top transition-colors hover:bg-[var(--bg-elevated)]/40"
                            >
                              <td className="px-4 py-3.5">
                                <div className="font-num text-xs font-semibold text-[var(--ink-primary)]">
                                  {b.refNo}
                                </div>
                                <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                                  {b.type === 'room' ? '教室' : '器材'}
                                  {b.isHiddenOther ? ' · 示範紀錄' : ''}
                                </div>
                              </td>
                              <td className="px-3 py-3.5">
                                <BookingStatusBadge status={b.status} />
                              </td>
                              <td className="px-3 py-3.5">
                                <div className="font-medium text-[var(--ink-primary)]">{b.ownerName}</div>
                                <div className="font-num text-xs text-[var(--ink-muted)]">{b.ownerId}</div>
                              </td>
                              <td className="px-3 py-3.5">
                                <div className="font-medium text-[var(--ink-primary)]">{target.primary}</div>
                                <div className="font-num mt-0.5 text-xs text-[var(--ink-muted)]">
                                  {target.secondary}
                                </div>
                                {b.isWeekendPaperNotice && (
                                  <div className="mt-1 text-[11px] font-medium text-[var(--st-warn-fg)]">
                                    假日須三方紙本簽核
                                  </div>
                                )}
                              </td>
                              <td className="max-w-[260px] px-3 py-3.5 text-xs text-[var(--ink-secondary)]">
                                <div className="line-clamp-2 font-medium text-[var(--ink-primary)]">
                                  {b.type === 'room'
                                    ? b.projectTitle || b.purposeCategory || '—'
                                    : b.purposeText || '—'}
                                </div>
                                {b.type === 'room' && b.headcount !== undefined && (
                                  <div className="mt-0.5 text-[var(--ink-muted)]">
                                    {b.headcount} 人{b.purposeCategory ? ` · ${b.purposeCategory}` : ''}
                                  </div>
                                )}
                                {b.rejectReason && (
                                  <div className="mt-1 line-clamp-2 text-[var(--st-err-fg)]">
                                    退回：{b.rejectReason}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                  {b.status === '審核中' && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => void handleReviewAction(b, 'approve', '已核准')}
                                        className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[8px] border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] px-2.5 text-xs font-medium text-[var(--st-avail-fg)] hover:opacity-90 disabled:opacity-50"
                                      >
                                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                        核准
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => openRejectModal(b)}
                                        className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[8px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-2.5 text-xs font-medium text-[var(--st-err-fg)] hover:opacity-90 disabled:opacity-50"
                                      >
                                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                                        退回
                                      </button>
                                    </>
                                  )}
                                  {b.status === '已核准待領取' && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => void handleReviewAction(b, 'pickup', '已標記領取（使用中）')}
                                        className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[8px] border border-[var(--st-info-border)] bg-[var(--st-info-bg)] px-2.5 text-xs font-medium text-[var(--st-info-fg)] hover:opacity-90 disabled:opacity-50"
                                      >
                                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                                        已領取
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => openRejectModal(b)}
                                        className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[8px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-2.5 text-xs font-medium text-[var(--st-err-fg)] hover:opacity-90 disabled:opacity-50"
                                      >
                                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                                        退回
                                      </button>
                                    </>
                                  )}
                                  {b.status === '使用中' && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleReviewAction(b, 'return', '已標記歸還（已完成）')}
                                      className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[8px] border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] px-2.5 text-xs font-medium text-[var(--st-avail-fg)] hover:opacity-90 disabled:opacity-50"
                                    >
                                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                      已歸還
                                    </button>
                                  )}
                                  {['審核中', '已核准待領取'].includes(b.status) && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleCancelBooking(b)}
                                      className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[8px] border border-[var(--border-line)] bg-[var(--bg-input)] px-2.5 text-xs font-medium text-[var(--ink-muted)] hover:border-[var(--border-hover)] hover:text-[var(--ink-primary)] disabled:opacity-50"
                                    >
                                      <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                                      取消
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setDetailTarget(b)}
                                    className="inline-flex min-h-[32px] cursor-pointer items-center rounded-[8px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                                  >
                                    詳情
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card List (clean at 390px) */}
                  <div className="divide-y divide-[var(--border-line)] md:hidden">
                    {filteredBookings.map((b) => {
                      const target = getTargetDisplay(b);
                      const isBusy = busyId === b.id;
                      return (
                        <div key={b.id} className="space-y-2.5 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-num text-xs font-semibold text-[var(--ink-muted)]">
                                {b.refNo} · {b.type === 'room' ? '教室' : '器材'}
                              </div>
                              <div className="mt-0.5 text-sm font-bold text-[var(--ink-primary)]">
                                {target.primary}
                              </div>
                            </div>
                            <BookingStatusBadge status={b.status} />
                          </div>

                          <div className="text-xs text-[var(--ink-secondary)]">
                            <div className="font-num">{target.secondary}</div>
                            <div className="mt-0.5">
                              申請人：{b.ownerName}（<span className="font-num">{b.ownerId}</span>）
                            </div>
                            {b.rejectReason && (
                              <div className="mt-1 text-[var(--st-err-fg)]">退回：{b.rejectReason}</div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {b.status === '審核中' && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleReviewAction(b, 'approve', '已核准')}
                                  className="min-h-[36px] cursor-pointer rounded-[8px] border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] px-3 text-xs font-medium text-[var(--st-avail-fg)] disabled:opacity-50"
                                >
                                  核准
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => openRejectModal(b)}
                                  className="min-h-[36px] cursor-pointer rounded-[8px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] px-3 text-xs font-medium text-[var(--st-err-fg)] disabled:opacity-50"
                                >
                                  退回
                                </button>
                              </>
                            )}
                            {b.status === '已核准待領取' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleReviewAction(b, 'pickup', '已標記領取（使用中）')}
                                className="min-h-[36px] cursor-pointer rounded-[8px] border border-[var(--st-info-border)] bg-[var(--st-info-bg)] px-3 text-xs font-medium text-[var(--st-info-fg)] disabled:opacity-50"
                              >
                                已領取
                              </button>
                            )}
                            {b.status === '使用中' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleReviewAction(b, 'return', '已標記歸還（已完成）')}
                                className="min-h-[36px] cursor-pointer rounded-[8px] border border-[var(--st-avail-border)] bg-[var(--st-avail-bg)] px-3 text-xs font-medium text-[var(--st-avail-fg)] disabled:opacity-50"
                              >
                                已歸還
                              </button>
                            )}
                            {['審核中', '已核准待領取'].includes(b.status) && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleCancelBooking(b)}
                                className="min-h-[36px] cursor-pointer rounded-[8px] border border-[var(--border-line)] bg-[var(--bg-input)] px-3 text-xs font-medium text-[var(--ink-muted)] disabled:opacity-50"
                              >
                                取消
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDetailTarget(b)}
                              className="ml-auto min-h-[36px] cursor-pointer rounded-[8px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-secondary)]"
                            >
                              詳情
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
              </>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-[var(--border-line)] bg-[var(--bg-footer)] px-4 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)] sm:px-2">
          <span>研究原型，非正式校務系統 · 管理後台僅供系辦人員操作</span>
          <span className="font-num">測試基準時間：{FIXED_NOW_LABEL}</span>
        </div>
      </footer>

      {/* Detail Modal */}
      {detailTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setDetailTarget(null)}
        >
          <div
            style={{ boxShadow: 'var(--shadow-modal)' }}
            className="fade-in-soft max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-num text-xs font-semibold text-[var(--ink-muted)]">
                  {detailTarget.refNo}
                </div>
                <h3 id="admin-detail-title" className="mt-1 text-lg font-bold text-[var(--ink-primary)]">
                  {getTargetDisplay(detailTarget).primary}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                aria-label="關閉詳情"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <BookingStatusBadge status={detailTarget.status} />
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-[var(--border-line)] pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">申請人</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink-primary)]">
                  {detailTarget.ownerName}（<span className="font-num">{detailTarget.ownerId}</span>）
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">借用日期與時段</dt>
                <dd className="font-num mt-0.5 text-[var(--ink-primary)]">
                  {getTargetDisplay(detailTarget).secondary}
                </dd>
              </div>
              {detailTarget.type === 'room' ? (
                <>
                  <div>
                    <dt className="text-xs text-[var(--ink-muted)]">用途分類</dt>
                    <dd className="mt-0.5 text-[var(--ink-primary)]">
                      {detailTarget.purposeCategory || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--ink-muted)]">使用人數</dt>
                    <dd className="font-num mt-0.5 text-[var(--ink-primary)]">
                      {detailTarget.headcount ?? '—'} 人
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[var(--ink-muted)]">課程或專題名稱</dt>
                    <dd className="mt-0.5 text-[var(--ink-primary)]">
                      {detailTarget.projectTitle || '—'}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[var(--ink-muted)]">指導老師</dt>
                    <dd className="mt-0.5 text-[var(--ink-primary)]">
                      {detailTarget.advisor || '—'}
                    </dd>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <dt className="text-xs text-[var(--ink-muted)]">借用數量</dt>
                    <dd className="font-num mt-0.5 text-[var(--ink-primary)]">
                      {detailTarget.quantity ?? 1} 件
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--ink-muted)]">借用用途</dt>
                    <dd className="mt-0.5 text-[var(--ink-primary)]">
                      {detailTarget.purposeText || '—'}
                    </dd>
                  </div>
                </>
              )}
              {detailTarget.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[var(--ink-muted)]">申請備註</dt>
                  <dd className="mt-0.5 whitespace-pre-wrap text-[var(--ink-primary)]">
                    {detailTarget.notes}
                  </dd>
                </div>
              )}
              {detailTarget.rejectReason && (
                <div className="sm:col-span-2 rounded-[10px] border border-[var(--st-err-border)] bg-[var(--st-err-bg)] p-3">
                  <dt className="text-xs font-medium text-[var(--st-err-fg)]">退回原因</dt>
                  <dd className="mt-0.5 text-sm text-[var(--st-err-fg)]">
                    {detailTarget.rejectReason}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">建立時間</dt>
                <dd className="font-num mt-0.5 text-xs text-[var(--ink-secondary)]">
                  {detailTarget.createdAt}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">最後更新</dt>
                <dd className="font-num mt-0.5 text-xs text-[var(--ink-secondary)]">
                  {detailTarget.updatedAt}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="min-h-[42px] cursor-pointer rounded-[10px] bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
              >
                關閉
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal with AI drafting */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-reject-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setRejectTarget(null)}
        >
          <form
            onSubmit={handleConfirmReject}
            style={{ boxShadow: 'var(--shadow-modal)' }}
            className="fade-in-soft w-full max-w-md rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="admin-reject-title" className="text-lg font-bold text-[var(--ink-primary)]">
              退回申請 · {rejectTarget.refNo}
            </h3>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {rejectTarget.ownerName} · {getTargetDisplay(rejectTarget).primary}
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="reject-keyword" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
                  關鍵問題（選填，供 AI 協助撰寫）
                </label>
                <div className="flex gap-2">
                  <input
                    id="reject-keyword"
                    type="text"
                    value={rejectKeyword}
                    onChange={(e) => setRejectKeyword(e.target.value)}
                    placeholder="例：缺少指導老師、與課程衝堂"
                    className="h-10 flex-1 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={draftingReason}
                    onClick={() => void handleAiDraftReject()}
                    className="flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] px-3 text-xs font-medium text-[var(--accent-soft-ink)] hover:bg-[var(--accent-soft-hover)] disabled:opacity-55"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>{draftingReason ? '撰寫中…' : 'AI 擬稿'}</span>
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reject-reason-text" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
                  退回原因說明（必填）
                </label>
                <textarea
                  id="reject-reason-text"
                  rows={3}
                  maxLength={200}
                  value={rejectReason}
                  onChange={(e) => {
                    setRejectReason(e.target.value);
                    if (rejectError) setRejectError(null);
                  }}
                  placeholder="請說明退回原因，協助學生修正後重新送出…"
                  className="w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-input)] p-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              {rejectError && (
                <div role="alert" className="text-xs font-medium text-[var(--st-err-fg)]">
                  {rejectError}
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-h-[42px] cursor-pointer rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={busyId === rejectTarget.id}
                className="min-h-[42px] cursor-pointer rounded-[10px] bg-[var(--st-err-fg)] px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-55"
              >
                確認退回
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Demo Data Confirm Modal */}
      {resetConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-reset-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setResetConfirmOpen(false)}
        >
          <div
            style={{ boxShadow: 'var(--shadow-modal)' }}
            className="fade-in-soft w-full max-w-sm rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-[var(--st-warn-fg)]">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <h3 id="admin-reset-title" className="text-base font-bold text-[var(--ink-primary)]">
                確定重置所有示範資料？
              </h3>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              此操作會將所有前台借用與審核紀錄恢復為初始測試狀態，並保留您已設定的管理員通行碼。
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="min-h-[40px] cursor-pointer rounded-[10px] border border-[var(--border-line)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                取消
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleResetDemo()}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-[var(--st-warn-fg)] px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-55"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{resetting ? '重置中…' : '確認重置'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
