import { CheckCircle2, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AdminConsoleView } from './components/AdminConsoleView';
import { AiAdvisorDrawer } from './components/AiAdvisorDrawer';
import { AvailabilityView } from './components/AvailabilityView';
import { EquipmentView } from './components/EquipmentView';
import { HeaderNav } from './components/HeaderNav';
import { LoginView } from './components/LoginView';
import { MyRequestsView } from './components/MyRequestsView';
import { RoomApplicationModal } from './components/RoomApplicationModal';
import { RoomDetailModal } from './components/RoomDetailModal';
import { RoomsView } from './components/RoomsView';
import { SubmittedModal } from './components/SubmittedModal';
import { FIXED_NOW_LABEL } from './shared/catalog';

function ToastBanner() {
  const { toast, clearToast } = useApp();
  if (!toast) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ boxShadow: 'var(--shadow-toast)' }}
      className="fade-in-soft fixed bottom-6 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center justify-between gap-3 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-3 text-sm text-[var(--ink-primary)]"
    >
      <div className="flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--st-avail-fg)]" aria-hidden="true" />
        <span>{toast}</span>
      </div>
      <button
        type="button"
        onClick={clearToast}
        aria-label="關閉訊息"
        className="cursor-pointer text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function AppShell() {
  const { user, authChecked, activeTab, adminOpen, setAdminOpen } = useApp();

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--ink-muted)]">
        載入系統中…
      </div>
    );
  }

  if (adminOpen) {
    return (
      <>
        <AdminConsoleView onClose={() => setAdminOpen(false)} />
        <ToastBanner />
      </>
    );
  }

  if (!user) {
    return (
      <>
        <LoginView />
        <ToastBanner />
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200">
      <HeaderNav />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {activeTab === 'rooms' && <RoomsView />}
        {activeTab === 'availability' && <AvailabilityView />}
        {activeTab === 'equipment' && <EquipmentView />}
        {activeTab === 'requests' && <MyRequestsView />}
      </main>

      <footer className="border-t border-[var(--border-line)] bg-[var(--bg-footer)] px-4 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)] sm:px-2">
          <span>研究原型，非正式校務系統</span>
          <span className="font-num">測試基準時間：{FIXED_NOW_LABEL}</span>
        </div>
      </footer>

      <RoomDetailModal />
      <RoomApplicationModal />
      <SubmittedModal />
      <AiAdvisorDrawer />
      <ToastBanner />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
