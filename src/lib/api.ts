import type {
  AdminAuthStatus,
  AdminBookingFilter,
  AdminOverviewResponse,
  AiCheckResponse,
  AiRecommendResponse,
  BookingRecord,
  EquipmentAvailabilityItem,
  PublicSlotCell,
  PublicUser,
  UsabilitySession,
  UsabilitySessionsResponse,
  UsabilityTaskId,
} from '../types/booking';

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'NTUT-ID-Booking',
};

async function request<T>(url: string, options?: RequestInit): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...JSON_HEADERS,
      ...(options?.headers || {}),
    },
  });
  let data = {} as T;
  try {
    data = (await res.json()) as T;
  } catch {
    // ignore empty body
  }
  return { ok: res.ok, status: res.status, data };
}

export const api = {
  me: () => request<{ user: PublicUser | null }>('/api/auth/me', { method: 'GET' }),

  login: (studentId: string, password: string) =>
    request<{ user?: PublicUser; error?: string; field?: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ studentId, password }),
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getAllRoomsAvailability: (date: string, excludeId?: string) => {
    const params = new URLSearchParams({ date });
    if (excludeId) params.set('excludeId', excludeId);
    return request<{ date: string; rooms: { roomCode: string; cells: PublicSlotCell[] }[] }>(
      `/api/availability/all?${params.toString()}`,
      { method: 'GET' }
    );
  },

  getSingleRoomAvailability: (roomCode: string, startDate: string, excludeId?: string) => {
    const params = new URLSearchParams({ roomCode, startDate });
    if (excludeId) params.set('excludeId', excludeId);
    return request<{ roomCode: string; days: { date: string; cells: PublicSlotCell[] }[] }>(
      `/api/availability/room?${params.toString()}`,
      { method: 'GET' }
    );
  },

  getEquipment: (borrowDate?: string, returnDate?: string, excludeId?: string) => {
    const params = new URLSearchParams();
    if (borrowDate) params.set('borrowDate', borrowDate);
    if (returnDate) params.set('returnDate', returnDate);
    if (excludeId) params.set('excludeId', excludeId);
    const qs = params.toString();
    return request<{ items: EquipmentAvailabilityItem[] }>(
      `/api/equipment${qs ? `?${qs}` : ''}`,
      { method: 'GET' }
    );
  },

  getMyBookings: () =>
    request<{ bookings: BookingRecord[] }>('/api/bookings/mine', { method: 'GET' }),

  submitRoomBooking: (payload: {
    roomCode: string;
    date: string;
    startHour: number;
    endHour: number;
    headcount: number;
    purposeCategory: string;
    projectTitle: string;
    advisor: string;
    notes: string;
    editBookingId?: string;
  }) =>
    request<{
      ok: boolean;
      error?: string;
      field?: string;
      suggestions?: { startHour: number; endHour: number }[];
      booking?: BookingRecord;
    }>('/api/bookings/room', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitEquipmentBooking: (payload: {
    equipmentId: string;
    quantity: number;
    borrowDate: string;
    returnDate: string;
    purposeText: string;
    notes: string;
    editBookingId?: string;
  }) =>
    request<{ ok: boolean; error?: string; field?: string; booking?: BookingRecord }>(
      '/api/bookings/equipment',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  cancelBooking: (id: string) =>
    request<{ ok: boolean; error?: string; booking?: BookingRecord }>(
      `/api/bookings/${encodeURIComponent(id)}/cancel`,
      { method: 'POST' }
    ),

  reviewBooking: (
    id: string,
    action: 'approve' | 'reject' | 'pickup' | 'return',
    rejectReason?: string
  ) =>
    request<{ ok: boolean; error?: string; booking?: BookingRecord }>(
      `/api/review/${encodeURIComponent(id)}`,
      {
        method: 'POST',
        body: JSON.stringify({ action, rejectReason }),
      }
    ),

  resetDemo: () => request<{ ok: boolean }>('/api/reset', { method: 'POST' }),

  aiRecommend: (prompt: string) =>
    request<AiRecommendResponse & { error?: string }>('/api/ai/recommend', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    }),

  aiCheckBooking: (payload: Record<string, unknown>) =>
    request<AiCheckResponse & { error?: string }>('/api/ai/check-booking', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  aiDraftRejection: (bookingSummary: string, keyword: string) =>
    request<{ reason?: string; error?: string }>('/api/ai/draft-rejection', {
      method: 'POST',
      body: JSON.stringify({ bookingSummary, keyword }),
    }),

  // ---------------- Admin Console APIs ----------------
  adminAuthStatus: () =>
    request<AdminAuthStatus>('/api/admin/auth/status', { method: 'GET' }),

  adminSetup: (passcode: string) =>
    request<AdminAuthStatus & { ok?: boolean; error?: string }>('/api/admin/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  adminLogin: (passcode: string) =>
    request<AdminAuthStatus & { ok?: boolean; error?: string }>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  adminLogout: () =>
    request<{ ok: boolean }>('/api/admin/auth/logout', { method: 'POST' }),

  adminOverview: () =>
    request<AdminOverviewResponse & { error?: string }>('/api/admin/overview', { method: 'GET' }),

  adminReviewBooking: (
    id: string,
    action: 'approve' | 'reject' | 'pickup' | 'return',
    rejectReason?: string
  ) =>
    request<{ ok: boolean; error?: string; booking?: BookingRecord }>(
      `/api/admin/bookings/${encodeURIComponent(id)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ action, rejectReason }),
      }
    ),

  adminCancelBooking: (id: string) =>
    request<{ ok: boolean; error?: string; booking?: BookingRecord }>(
      `/api/admin/bookings/${encodeURIComponent(id)}/cancel`,
      { method: 'POST' }
    ),

  adminResetDemo: () =>
    request<{ ok: boolean; error?: string }>('/api/admin/reset', { method: 'POST' }),

  adminExportCsvUrl: (filter: AdminBookingFilter, scope: 'all' | 'filtered' = 'filtered') => {
    const params = new URLSearchParams({ scope });
    if (scope === 'filtered') {
      if (filter.type && filter.type !== 'all') params.set('type', filter.type);
      if (filter.status && filter.status !== 'all') params.set('status', filter.status);
      if (filter.q?.trim()) params.set('q', filter.q.trim());
      if (filter.dateFrom) params.set('dateFrom', filter.dateFrom);
      if (filter.dateTo) params.set('dateTo', filter.dateTo);
      if (filter.includeSeeded === false) params.set('includeSeeded', 'false');
    }
    return `/api/admin/export.csv?${params.toString()}`;
  },

  // ---------------- Admin Usability Testing APIs ----------------
  adminGetUsabilitySessions: () =>
    request<UsabilitySessionsResponse & { error?: string }>('/api/admin/usability/sessions', {
      method: 'GET',
    }),

  adminCreateUsabilitySession: (payload: {
    participantId: string;
    experimentDate: string;
    notes?: string;
    setActive?: boolean;
  }) =>
    request<{
      ok?: boolean;
      error?: string;
      session?: UsabilitySession;
      activeParticipantId?: string | null;
    }>('/api/admin/usability/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminSetActiveUsability: (participantId: string | null) =>
    request<{ ok?: boolean; error?: string; activeParticipantId?: string | null }>(
      '/api/admin/usability/active',
      {
        method: 'POST',
        body: JSON.stringify({ participantId }),
      }
    ),

  adminUsabilityTaskAction: (
    participantId: string,
    payload: {
      taskId: UsabilityTaskId;
      action: 'start' | 'complete' | 'abort' | 'reset';
      durationSeconds?: number;
      wallStartMs?: number;
      wallEndMs?: number;
    }
  ) =>
    request<{ ok?: boolean; error?: string; session?: UsabilitySession }>(
      `/api/admin/usability/sessions/${encodeURIComponent(participantId)}/task`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  adminDeleteUsabilitySession: (participantId: string) =>
    request<{ ok?: boolean; error?: string; activeParticipantId?: string | null }>(
      `/api/admin/usability/sessions/${encodeURIComponent(participantId)}`,
      { method: 'DELETE' }
    ),

  adminUsabilityExportUrl: (participantId: string) =>
    `/api/admin/usability/sessions/${encodeURIComponent(participantId)}/export.txt`,
};

