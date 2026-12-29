export type NavTab = 'rooms' | 'availability' | 'equipment' | 'requests';

export type RoomCategory = 'general' | 'photo' | 'meeting' | 'access_card';

export type EquipmentRestriction = 'none' | 'product_only' | 'furniture_only' | 'pending_check';

export type UserTrack = '產品組' | '家室組';

export type BookingStatus =
  | '審核中'
  | '已核准待領取'
  | '使用中'
  | '已完成'
  | '已退回'
  | '已取消';

export type PurposeCategory =
  | '課程專題實作'
  | '畢業設計製作'
  | '作品拍攝'
  | '小組討論'
  | '評圖或發表'
  | '其他';

export type SlotCellState =
  | 'available'
  | 'class'
  | 'booked'
  | 'pending'
  | 'mine'
  | 'past';

export interface PublicUser {
  studentId: string;
  name: string;
  yearText: string;
  track: UserTrack;
}

export interface RoomInfo {
  code: string;
  name: string;
  displayName: string;
  floor: string;
  category: RoomCategory;
  pickupMethod: string;
  accentHex: string;
}

export interface EquipmentInfo {
  id: string;
  name: string;
  totalStock: number;
  restriction: EquipmentRestriction;
  restrictionLabel: string;
}

export interface ClassBlock {
  roomCode: string;
  date: string; // YYYY-MM-DD
  startHour: number; // 8..21
  endHour: number; // 9..22
  label: string;
}

export interface BookingRecord {
  id: string;
  refNo: string;
  type: 'room' | 'equipment';
  ownerId: string; // studentId (never exposed on other users' availability responses!)
  ownerName: string;
  status: BookingStatus;
  createdAt: string; // ISO string relative to fixed clock
  updatedAt: string;
  isHiddenOther?: boolean; // true for seeded "other people's" bookings
  // Room fields
  roomCode?: string;
  date?: string; // YYYY-MM-DD
  startHour?: number; // 8..21
  endHour?: number; // 9..22
  headcount?: number;
  purposeCategory?: PurposeCategory;
  projectTitle?: string;
  advisor?: string;
  // Equipment fields
  equipmentId?: string;
  quantity?: number;
  borrowDate?: string; // YYYY-MM-DD
  returnDate?: string; // YYYY-MM-DD
  purposeText?: string;
  // Shared
  notes?: string;
  rejectReason?: string;
  isWeekendPaperNotice?: boolean;
}

/** Public anonymized cell returned to frontend for occupancy grid (never leaks other users' PII) */
export interface PublicSlotCell {
  roomCode: string;
  date: string;
  hour: number; // 8..21 representing hour..hour+1
  state: SlotCellState;
  label: string; // e.g. '課程使用', '小組討論', '可借'
  startHour?: number;
  endHour?: number;
  bookingId?: string; // only present when state === 'mine'
}

export interface EquipmentAvailabilityItem extends EquipmentInfo {
  availableStock: number;
  status: '可借' | '已借完' | '不符資格';
  ineligibleReason?: string;
}

export interface AiRoomRecommendation {
  roomCode: string;
  date: string;
  startHour: number;
  endHour: number;
  reason: string;
}

export interface AiEquipmentRecommendation {
  equipmentId: string;
  equipmentName: string;
  quantity: number;
  reason: string;
}

export interface AiRecommendResponse {
  summary: string;
  warnings: string[];
  rooms: AiRoomRecommendation[];
  equipment: AiEquipmentRecommendation[];
}

export interface AiCheckResponse {
  verdict: 'ready' | 'attention';
  summary: string;
  tips: string[];
  suggestedEquipmentIds: string[];
}

export interface AdminAuthStatus {
  authenticated: boolean;
  configured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
}

export interface AdminBookingFilter {
  type?: 'all' | 'room' | 'equipment';
  status?: 'all' | BookingStatus;
  q?: string;
  dateFrom?: string;
  dateTo?: string;
  includeSeeded?: boolean;
}

export interface AdminEquipmentSnapshotItem {
  id: string;
  name: string;
  totalStock: number;
  activeBorrowed: number;
  remaining: number;
  restrictionLabel: string;
}

export interface AdminRoomUtilizationItem {
  roomCode: string;
  name: string;
  floor: string;
  classHours: number;
  bookedHours: number;
  pendingHours: number;
  availableHours: number;
}

export interface AdminSummaryMetrics {
  totalBookings: number;
  pendingCount: number;
  approvedCount: number;
  inUseCount: number;
  completedCount: number;
  returnedCount: number;
  cancelledCount: number;
  roomBookingsCount: number;
  equipmentBookingsCount: number;
}

export interface AdminOverviewResponse {
  summary: AdminSummaryMetrics;
  bookings: BookingRecord[];
  equipmentSnapshot: AdminEquipmentSnapshotItem[];
  roomUtilizationToday: AdminRoomUtilizationItem[];
}

export type UsabilityTaskId =
  | 'task-01'
  | 'task-02'
  | 'task-03'
  | 'task-04'
  | 'task-05'
  | 'task-06';

export type UsabilityTaskStatus = 'pending' | 'running' | 'completed' | 'aborted';

export type UsabilityTaskSource = 'none' | 'auto' | 'manual';

export interface UsabilityTaskRecord {
  id: UsabilityTaskId;
  code: string;
  name: string;
  status: UsabilityTaskStatus;
  source: UsabilityTaskSource;
  durationSeconds: number | null;
  startedAt: string | null;
  endedAt: string | null;
  runningWallStartMs: number | null;
}

export interface UsabilitySession {
  participantId: string;
  studentId?: string | null;
  experimentDate: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  experimentStartedAt: string | null;
  experimentEndedAt: string | null;
  exportedAt: string | null;
  autoCreated?: boolean;
  tasks: UsabilityTaskRecord[];
}

export interface UsabilitySessionsResponse {
  activeParticipantId: string | null;
  sessions: UsabilitySession[];
}
