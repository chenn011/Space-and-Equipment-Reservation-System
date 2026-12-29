import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api } from '../lib/api';
import {
  silentResetTracker,
  silentTaskComplete,
  silentTaskStart,
} from '../lib/silentTracker';
import type {
  BookingRecord,
  EquipmentAvailabilityItem,
  NavTab,
  PublicUser,
} from '../types/booking';

export type ThemeMode = 'dark' | 'light';

export interface RoomFormPreset {
  roomCode?: string;
  date?: string;
  startHour?: number | '';
  endHour?: number | '';
  editBooking?: BookingRecord;
}

export interface EquipmentFormPreset {
  equipmentId?: string;
  borrowDate?: string;
  returnDate?: string;
  editBooking?: BookingRecord;
}

export interface SubmittedModalState {
  booking: BookingRecord;
  isRevision: boolean;
}

interface AppContextValue {
  user: PublicUser | null;
  authChecked: boolean;
  login: (studentId: string, password: string) => Promise<{ ok: boolean; error?: string; field?: string }>;
  logout: () => Promise<void>;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  myBookings: BookingRecord[];
  refreshBookings: () => Promise<void>;
  equipmentDateRange: { borrowDate: string; returnDate: string };
  setEquipmentDateRange: (range: { borrowDate: string; returnDate: string }) => void;
  equipmentList: EquipmentAvailabilityItem[];
  refreshEquipment: (borrowDate?: string, returnDate?: string) => Promise<void>;
  dataVersion: number;
  bumpDataVersion: () => void;
  // Modals & navigation presets
  detailRoomCode: string | null;
  openRoomDetail: (code: string) => void;
  closeRoomDetail: () => void;
  roomFormPreset: RoomFormPreset | null;
  openRoomForm: (preset?: RoomFormPreset) => void;
  closeRoomForm: () => void;
  equipmentFormPreset: EquipmentFormPreset | null;
  openEquipmentForm: (preset?: EquipmentFormPreset) => void;
  closeEquipmentForm: () => void;
  submittedModal: SubmittedModalState | null;
  showSubmitted: (booking: BookingRecord, isRevision: boolean) => void;
  closeSubmitted: () => void;
  newlySubmittedId: string | null;
  jumpToBooking: (bookingId: string) => void;
  aiAdvisorOpen: boolean;
  setAiAdvisorOpen: (open: boolean) => void;
  reviewTestMode: boolean;
  setReviewTestMode: (on: boolean) => void;
  resetDemoData: () => Promise<void>;
  toast: string | null;
  showToast: (msg: string) => void;
  clearToast: () => void;
  pendingCount: number;
  loginGreeting: string | null;
  clearGreeting: () => void;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  adminOpen: boolean;
  setAdminOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTabState] = useState<NavTab>('rooms');
  const [myBookings, setMyBookings] = useState<BookingRecord[]>([]);
  const [equipmentDateRange, setEquipmentDateRange] = useState({
    borrowDate: '',
    returnDate: '',
  });
  const [equipmentList, setEquipmentList] = useState<EquipmentAvailabilityItem[]>([]);
  const [dataVersion, setDataVersion] = useState(0);

  const [detailRoomCode, setDetailRoomCode] = useState<string | null>(null);
  const [roomFormPreset, setRoomFormPreset] = useState<RoomFormPreset | null>(null);
  const [equipmentFormPreset, setEquipmentFormPreset] = useState<EquipmentFormPreset | null>(null);
  const [submittedModal, setSubmittedModal] = useState<SubmittedModalState | null>(null);
  const [newlySubmittedId, setNewlySubmittedId] = useState<string | null>(null);
  const [aiAdvisorOpen, setAiAdvisorOpen] = useState(false);
  const [reviewTestMode, setReviewTestMode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [loginGreeting, setLoginGreeting] = useState<string | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('ntut-id-theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    document.documentElement.setAttribute('data-theme', mode);
    try {
      localStorage.setItem('ntut-id-theme', mode);
    } catch {
      // ignore storage quota errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(id);
  }, [toast]);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const refreshBookings = useCallback(async () => {
    const res = await api.getMyBookings();
    if (res.ok && Array.isArray(res.data.bookings)) {
      setMyBookings(res.data.bookings);
      try {
        localStorage.setItem('ntut-id-my-bookings-mirror', JSON.stringify(res.data.bookings));
      } catch {
        // ignore storage quota errors
      }
    }
  }, []);

  const refreshEquipment = useCallback(async (borrowDate?: string, returnDate?: string) => {
    const res = await api.getEquipment(borrowDate, returnDate);
    if (res.ok && Array.isArray(res.data.items)) {
      setEquipmentList(res.data.items);
    }
  }, []);

  // Verify existing session cookie on page load (persists across reload, clears on tab close)
  useEffect(() => {
    let mounted = true;
    (async () => {
      const res = await api.me();
      if (!mounted) return;
      if (res.ok && res.data.user) {
        setUser(res.data.user);
        silentResetTracker();
        silentTaskStart('task-01');
      }
      setAuthChecked(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Fetch user's bookings and equipment stock whenever signed in or date range changes
  useEffect(() => {
    if (!user) {
      setMyBookings([]);
      setEquipmentList([]);
      return;
    }
    void refreshBookings();
    void refreshEquipment(equipmentDateRange.borrowDate || undefined, equipmentDateRange.returnDate || undefined);
  }, [user, dataVersion, equipmentDateRange.borrowDate, equipmentDateRange.returnDate, refreshBookings, refreshEquipment]);

  const setActiveTab = useCallback((tab: NavTab) => {
    setActiveTabState(tab);
    if (tab === 'rooms') {
      silentTaskStart('task-01');
    } else if (tab === 'availability') {
      silentTaskComplete('task-01');
      silentTaskComplete('task-02');
      silentTaskStart('task-03');
    } else if (tab === 'requests') {
      silentTaskStart('task-05');
    }
  }, []);

  const login = useCallback(async (studentId: string, password: string) => {
    const res = await api.login(studentId, password);
    if (!res.ok || !res.data.user) {
      return { ok: false, error: res.data.error || '登入失敗', field: res.data.field };
    }
    setUser(res.data.user);
    setActiveTabState('rooms');
    setLoginGreeting(`你好，${res.data.user.name}`);
    setNewlySubmittedId(null);
    setReviewTestMode(false);
    setDataVersion((v) => v + 1);
    silentResetTracker();
    silentTaskStart('task-01');
    return { ok: true };
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    silentResetTracker();
    setUser(null);
    setDetailRoomCode(null);
    setRoomFormPreset(null);
    setEquipmentFormPreset(null);
    setSubmittedModal(null);
    setAiAdvisorOpen(false);
    setNewlySubmittedId(null);
    setReviewTestMode(false);
    setLoginGreeting(null);
  }, []);

  const resetDemoData = useCallback(async () => {
    const res = await api.resetDemo();
    if (res.ok) {
      setNewlySubmittedId(null);
      setDataVersion((v) => v + 1);
      showToast('已重置所有示範借用資料');
    }
  }, [showToast]);

  const showSubmitted = useCallback((booking: BookingRecord, isRevision: boolean) => {
    if (booking.type === 'room') {
      silentTaskComplete('task-04');
    }
    setNewlySubmittedId(booking.id);
    setSubmittedModal({ booking, isRevision });
    setDataVersion((v) => v + 1);
  }, []);

  const jumpToBooking = useCallback((bookingId: string) => {
    setSubmittedModal(null);
    setNewlySubmittedId(bookingId);
    setActiveTabState('requests');
    silentTaskStart('task-05');
  }, []);

  const pendingCount = useMemo(
    () => myBookings.filter((b) => b.status === '審核中').length,
    [myBookings]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      authChecked,
      login,
      logout,
      activeTab,
      setActiveTab,
      myBookings,
      refreshBookings,
      equipmentDateRange,
      setEquipmentDateRange,
      equipmentList,
      refreshEquipment,
      dataVersion,
      bumpDataVersion,
      detailRoomCode,
      openRoomDetail: (code) => {
        silentTaskComplete('task-01');
        silentTaskStart('task-02');
        setDetailRoomCode(code);
      },
      closeRoomDetail: () => setDetailRoomCode(null),
      roomFormPreset,
      openRoomForm: (preset) => {
        silentTaskComplete('task-03');
        silentTaskStart('task-04');
        setDetailRoomCode(null);
        setRoomFormPreset(preset ?? {});
      },
      closeRoomForm: () => setRoomFormPreset(null),
      equipmentFormPreset,
      openEquipmentForm: (preset) => setEquipmentFormPreset(preset ?? {}),
      closeEquipmentForm: () => setEquipmentFormPreset(null),
      submittedModal,
      showSubmitted,
      closeSubmitted: () => setSubmittedModal(null),
      newlySubmittedId,
      jumpToBooking,
      aiAdvisorOpen,
      setAiAdvisorOpen,
      reviewTestMode,
      setReviewTestMode,
      resetDemoData,
      toast,
      showToast,
      clearToast: () => setToast(null),
      pendingCount,
      loginGreeting,
      clearGreeting: () => setLoginGreeting(null),
      theme,
      setTheme,
      adminOpen,
      setAdminOpen,
    }),
    [
      user,
      authChecked,
      login,
      logout,
      activeTab,
      setActiveTab,
      myBookings,
      refreshBookings,
      equipmentDateRange,
      equipmentList,
      refreshEquipment,
      dataVersion,
      bumpDataVersion,
      detailRoomCode,
      roomFormPreset,
      equipmentFormPreset,
      submittedModal,
      showSubmitted,
      newlySubmittedId,
      jumpToBooking,
      aiAdvisorOpen,
      reviewTestMode,
      resetDemoData,
      toast,
      showToast,
      pendingCount,
      loginGreeting,
      theme,
      setTheme,
      adminOpen,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
