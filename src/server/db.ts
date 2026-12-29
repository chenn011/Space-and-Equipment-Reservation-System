import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  CLASS_BLOCKS,
  createSeedBookings,
  dateRangesOverlap,
  EQUIPMENT_LIST,
  FIXED_NOW_DATE,
  FIXED_NOW_HOUR,
  HOURS,
  isDateInAllowedRange,
  isEquipmentEligible,
  isSlotInPast,
  ROOMS,
} from '../shared/catalog.ts';
import type {
  AdminAuthStatus,
  AdminBookingFilter,
  AdminOverviewResponse,
  BookingRecord,
  BookingStatus,
  EquipmentAvailabilityItem,
  PublicSlotCell,
  PublicUser,
  UsabilitySession,
  UsabilitySessionsResponse,
  UsabilityTaskId,
} from '../types/booking.ts';
import {
  buildUsabilityExportFilename,
  buildUsabilityTxtReport,
  createInitialUsabilityTasks,
  formatWallDateTime,
  getTodayWallDate,
  USABILITY_TASK_ID_SET,
} from '../shared/usability.ts';

interface StoredUserAccount extends PublicUser {
  salt: string;
  passwordHash: string;
}

interface StoredAdminAuth {
  salt: string;
  passwordHash: string;
  claimedAt: string;
}

interface StoreFile {
  bookings: BookingRecord[];
  seq: number;
  adminAuth?: StoredAdminAuth;
  usabilitySessions?: Record<string, UsabilitySession>;
  activeUsabilityParticipantId?: string | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

// Verify resolved path stays strictly inside DATA_DIR
function assertConfined(target: string): string {
  const resolved = path.resolve(target);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Unsafe storage path');
  }
  return resolved;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

// Fictional test accounts specified by the prompt, hashed with scrypt at boot
const TEST_PASS = 'demo1234';
const ACCOUNTS: StoredUserAccount[] = [
  (() => {
    const salt = 'ntut-id-seed-lin-01';
    return {
      studentId: '114588011',
      name: '林知行',
      yearText: '工設系大三',
      track: '產品組' as const,
      salt,
      passwordHash: hashPassword(TEST_PASS, salt),
    };
  })(),
  (() => {
    const salt = 'ntut-id-seed-chen-02';
    return {
      studentId: '114588022',
      name: '陳以安',
      yearText: '工設系大三',
      track: '家室組' as const,
      salt,
      passwordHash: hashPassword(TEST_PASS, salt),
    };
  })(),
];

export function verifyCredentials(studentId: string, password: string): PublicUser | null {
  const acct = ACCOUNTS.find((a) => a.studentId === studentId.trim());
  if (!acct) return null;
  const candidate = hashPassword(password, acct.salt);
  const aBuf = Buffer.from(candidate, 'hex');
  const bBuf = Buffer.from(acct.passwordHash, 'hex');
  if (aBuf.length !== bBuf.length) return null;
  if (!crypto.timingSafeEqual(aBuf, bBuf)) return null;
  return {
    studentId: acct.studentId,
    name: acct.name,
    yearText: acct.yearText,
    track: acct.track,
  };
}

export function getPublicUserById(studentId: string): PublicUser | null {
  const acct = ACCOUNTS.find((a) => a.studentId === studentId);
  if (!acct) return null;
  return {
    studentId: acct.studentId,
    name: acct.name,
    yearText: acct.yearText,
    track: acct.track,
  };
}

const ACTIVE_OCCUPYING_STATUSES: Set<BookingStatus> = new Set([
  '審核中',
  '已核准待領取',
  '使用中',
]);

function readStore(): StoreFile {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const safePath = assertConfined(STORE_PATH);
    if (!fs.existsSync(safePath)) {
      const initial: StoreFile = { bookings: createSeedBookings(), seq: 100 };
      writeStore(initial);
      return initial;
    }
    const raw = fs.readFileSync(safePath, 'utf8');
    const parsed = JSON.parse(raw) as StoreFile;
    if (!Array.isArray(parsed.bookings)) {
      const initial: StoreFile = { bookings: createSeedBookings(), seq: 100 };
      writeStore(initial);
      return initial;
    }
    return parsed;
  } catch {
    return { bookings: createSeedBookings(), seq: 100 };
  }
}

function writeStore(store: StoreFile): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const safePath = assertConfined(STORE_PATH);
  const tmpPath = assertConfined(path.resolve(DATA_DIR, `store.${process.pid}.tmp`));
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, safePath);
}

export function listAllBookings(): BookingRecord[] {
  return readStore().bookings;
}

export function listUserBookings(studentId: string): BookingRecord[] {
  return readStore().bookings.filter((b) => b.ownerId === studentId && !b.isHiddenOther);
}

export function resetDemoStore(): StoreFile {
  const current = readStore();
  const fresh: StoreFile = {
    bookings: createSeedBookings(),
    seq: 100,
    ...(current.adminAuth ? { adminAuth: current.adminAuth } : {}),
    ...(current.usabilitySessions ? { usabilitySessions: current.usabilitySessions } : {}),
    ...(current.activeUsabilityParticipantId !== undefined
      ? { activeUsabilityParticipantId: current.activeUsabilityParticipantId }
      : {}),
  };
  writeStore(fresh);
  return fresh;
}

export function makeRefNo(type: 'room' | 'equipment', dateStr: string, seq: number): string {
  const prefix = type === 'room' ? 'RM' : 'EQ';
  const compact = dateStr.replace(/-/g, '').slice(2);
  return `${prefix}-${compact}-${String(seq).padStart(2, '0')}`;
}

export function getRoomDayCells(
  roomCode: string,
  date: string,
  viewerStudentId: string,
  excludeBookingId?: string
): PublicSlotCell[] {
  const bookings = listAllBookings();
  return HOURS.map((hour) => {
    const past = isSlotInPast(date, hour);

    // 1. Class schedule always takes precedence in display
    const cls = CLASS_BLOCKS.find(
      (c) => c.roomCode === roomCode && c.date === date && hour >= c.startHour && hour < c.endHour
    );
    if (cls) {
      return {
        roomCode,
        date,
        hour,
        state: 'class',
        label: '課程使用',
        startHour: cls.startHour,
        endHour: cls.endHour,
      };
    }

    // 2. Active bookings (never leak other users' name/studentId!)
    const hit = bookings.find(
      (b) =>
        b.type === 'room' &&
        b.id !== excludeBookingId &&
        b.roomCode === roomCode &&
        b.date === date &&
        ACTIVE_OCCUPYING_STATUSES.has(b.status) &&
        b.startHour !== undefined &&
        b.endHour !== undefined &&
        hour >= b.startHour &&
        hour < b.endHour
    );
    if (hit) {
      const isMine = hit.ownerId === viewerStudentId && !hit.isHiddenOther;
      if (isMine) {
        return {
          roomCode,
          date,
          hour,
          state: 'mine',
          label: hit.projectTitle || hit.purposeCategory || '我的預約',
          startHour: hit.startHour,
          endHour: hit.endHour,
          bookingId: hit.id,
        };
      }
      return {
        roomCode,
        date,
        hour,
        state: hit.status === '審核中' ? 'pending' : 'booked',
        label: hit.purposeCategory || hit.projectTitle || (hit.status === '審核中' ? '審核中' : '已借出'),
        startHour: hit.startHour,
        endHour: hit.endHour,
      };
    }

    if (past) {
      return {
        roomCode,
        date,
        hour,
        state: 'past',
        label: '已過時段',
      };
    }

    return {
      roomCode,
      date,
      hour,
      state: 'available',
      label: '可借',
    };
  });
}

export function suggestSameDayRanges(
  roomCode: string,
  date: string,
  viewerStudentId: string,
  excludeBookingId?: string
): { startHour: number; endHour: number }[] {
  const cells = getRoomDayCells(roomCode, date, viewerStudentId, excludeBookingId);
  const ranges: { startHour: number; endHour: number }[] = [];
  let start: number | null = null;
  for (const c of cells) {
    if (c.state === 'available') {
      if (start === null) start = c.hour;
    } else if (start !== null) {
      ranges.push({ startHour: start, endHour: c.hour });
      start = null;
    }
  }
  if (start !== null) ranges.push({ startHour: start, endHour: 22 });
  return ranges;
}

export function getEquipmentAvailability(
  viewer: PublicUser,
  borrowDate?: string,
  returnDate?: string,
  excludeBookingId?: string
): EquipmentAvailabilityItem[] {
  const bookings = listAllBookings();
  const hasRange =
    Boolean(borrowDate) &&
    Boolean(returnDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(borrowDate!) &&
    /^\d{4}-\d{2}-\d{2}$/.test(returnDate!) &&
    borrowDate! <= returnDate!;

  return EQUIPMENT_LIST.map((item) => {
    let used = 0;
    if (hasRange) {
      for (const b of bookings) {
        if (b.type !== 'equipment') continue;
        if (b.id === excludeBookingId) continue;
        if (b.equipmentId !== item.id) continue;
        if (!ACTIVE_OCCUPYING_STATUSES.has(b.status)) continue;
        if (
          b.borrowDate &&
          b.returnDate &&
          dateRangesOverlap(borrowDate!, returnDate!, b.borrowDate, b.returnDate)
        ) {
          used += b.quantity ?? 0;
        }
      }
    }
    const availableStock = Math.max(0, item.totalStock - used);
    const { eligible, reason } = isEquipmentEligible(item.restriction, viewer.track);
    let status: EquipmentAvailabilityItem['status'] = '可借';
    if (!eligible) status = '不符資格';
    else if (availableStock === 0) status = '已借完';

    return {
      ...item,
      availableStock,
      status,
      ineligibleReason: reason,
    };
  });
}

export function hasRoomConflict(
  roomCode: string,
  date: string,
  startHour: number,
  endHour: number,
  excludeBookingId?: string
): boolean {
  for (const cls of CLASS_BLOCKS) {
    if (cls.roomCode === roomCode && cls.date === date) {
      if (startHour < cls.endHour && cls.startHour < endHour) return true;
    }
  }
  const bookings = listAllBookings();
  for (const b of bookings) {
    if (b.type !== 'room' || b.id === excludeBookingId) continue;
    if (b.roomCode !== roomCode || b.date !== date) continue;
    if (!ACTIVE_OCCUPYING_STATUSES.has(b.status)) continue;
    if (
      b.startHour !== undefined &&
      b.endHour !== undefined &&
      startHour < b.endHour &&
      b.startHour < endHour
    ) {
      return true;
    }
  }
  return false;
}

export function createRoomBooking(
  user: PublicUser,
  payload: {
    roomCode: string;
    date: string;
    startHour: number;
    endHour: number;
    headcount: number;
    purposeCategory: string;
    projectTitle: string;
    advisor?: string;
    notes?: string;
    editBookingId?: string;
  }
): { ok: boolean; error?: string; field?: string; suggestions?: { startHour: number; endHour: number }[]; booking?: BookingRecord } {
  const room = ROOMS.find((r) => r.code === payload.roomCode);
  if (!room) return { ok: false, field: 'roomCode', error: '找不到指定的教室。' };

  if (!payload.date || !/^\d{4}-\d{2}-\d{2}$/.test(payload.date)) {
    return { ok: false, field: 'date', error: '請先選擇日期。' };
  }
  if (!isDateInAllowedRange(payload.date)) {
    return { ok: false, field: 'date', error: '僅能申請 2026-12-01 起 30 天內的日期。' };
  }

  const startHour = Number(payload.startHour);
  const endHour = Number(payload.endHour);
  if (!Number.isInteger(startHour) || !Number.isInteger(endHour) || startHour < 8 || endHour > 22 || endHour <= startHour) {
    return { ok: false, field: 'time', error: '請選擇有效的連續整點時段（08:00–22:00）。' };
  }
  if (payload.date === FIXED_NOW_DATE && startHour < FIXED_NOW_HOUR) {
    return { ok: false, field: 'time', error: '無法選擇已過去的時段（目前為 2026-12-01 14:00）。' };
  }

  const store = readStore();
  let editing: BookingRecord | undefined;
  if (payload.editBookingId) {
    editing = store.bookings.find((b) => b.id === payload.editBookingId);
    if (!editing || editing.ownerId !== user.studentId || editing.isHiddenOther) {
      return { ok: false, error: '無權限修改此筆申請。' };
    }
    if (!['審核中', '已核准待領取', '已退回'].includes(editing.status)) {
      return { ok: false, error: '目前狀態無法修改。' };
    }
  }

  if (hasRoomConflict(room.code, payload.date, startHour, endHour, editing?.id)) {
    return {
      ok: false,
      field: 'time',
      error: '所選時段與課程或其他借用重疊，請參考同日其他可借時段。',
      suggestions: suggestSameDayRanges(room.code, payload.date, user.studentId, editing?.id),
    };
  }

  const headcount = Number(payload.headcount);
  if (!Number.isInteger(headcount) || headcount < 1 || headcount > 99) {
    return { ok: false, field: 'headcount', error: '請輸入有效的使用人數。' };
  }

  const title = (payload.projectTitle || '').trim();
  if (!title) {
    return { ok: false, field: 'projectTitle', error: '請填寫課程或專題名稱。' };
  }

  const advisor = (payload.advisor || '').trim();
  if (!advisor) {
    return { ok: false, field: 'advisor', error: '請填寫指導老師。' };
  }

  const dayOfWeek = new Date(`${payload.date}T00:00:00Z`).getUTCDay();
  const isWknd = dayOfWeek === 0 || dayOfWeek === 6;

  let record: BookingRecord;
  if (editing) {
    record = {
      ...editing,
      roomCode: room.code,
      date: payload.date,
      startHour,
      endHour,
      headcount,
      purposeCategory: payload.purposeCategory as BookingRecord['purposeCategory'],
      projectTitle: title.slice(0, 120),
      advisor: advisor.slice(0, 60),
      notes: (payload.notes || '').trim().slice(0, 300),
      status: '審核中',
      rejectReason: undefined,
      isWeekendPaperNotice: isWknd,
      updatedAt: `${FIXED_NOW_DATE}T14:00:00`,
    };
    store.bookings = store.bookings.map((b) => (b.id === record.id ? record : b));
  } else {
    store.seq += 1;
    record = {
      id: `bk-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      refNo: makeRefNo('room', payload.date, store.seq),
      type: 'room',
      ownerId: user.studentId,
      ownerName: user.name,
      status: '審核中',
      createdAt: `${FIXED_NOW_DATE}T14:00:${String(store.seq % 60).padStart(2, '0')}`,
      updatedAt: `${FIXED_NOW_DATE}T14:00:${String(store.seq % 60).padStart(2, '0')}`,
      roomCode: room.code,
      date: payload.date,
      startHour,
      endHour,
      headcount,
      purposeCategory: payload.purposeCategory as BookingRecord['purposeCategory'],
      projectTitle: title.slice(0, 120),
      advisor: advisor.slice(0, 60),
      notes: (payload.notes || '').trim().slice(0, 300),
      isWeekendPaperNotice: isWknd,
    };
    store.bookings = [record, ...store.bookings];
  }

  writeStore(store);
  return { ok: true, booking: record };
}

export function createEquipmentBooking(
  user: PublicUser,
  payload: {
    equipmentId: string;
    quantity: number;
    borrowDate: string;
    returnDate: string;
    purposeText: string;
    notes?: string;
    editBookingId?: string;
  }
): { ok: boolean; error?: string; field?: string; booking?: BookingRecord } {
  const item = EQUIPMENT_LIST.find((e) => e.id === payload.equipmentId);
  if (!item) return { ok: false, error: '找不到指定的器材。' };

  const elig = isEquipmentEligible(item.restriction, user.track);
  if (!elig.eligible) {
    return { ok: false, error: elig.reason || '您的組別不符合此器材的借用資格。' };
  }

  if (!isDateInAllowedRange(payload.borrowDate)) {
    return { ok: false, field: 'borrowDate', error: '借用日期須在今天起 30 天內。' };
  }
  if (!isDateInAllowedRange(payload.returnDate)) {
    return { ok: false, field: 'returnDate', error: '歸還日期須在今天起 30 天內。' };
  }
  if (payload.returnDate < payload.borrowDate) {
    return { ok: false, field: 'returnDate', error: '歸還日期不可早於借用日期。' };
  }

  const store = readStore();
  let editing: BookingRecord | undefined;
  if (payload.editBookingId) {
    editing = store.bookings.find((b) => b.id === payload.editBookingId);
    if (!editing || editing.ownerId !== user.studentId || editing.isHiddenOther) {
      return { ok: false, error: '無權限修改此筆申請。' };
    }
    if (!['審核中', '已核准待領取', '已退回'].includes(editing.status)) {
      return { ok: false, error: '目前狀態無法修改。' };
    }
  }

  const availList = getEquipmentAvailability(user, payload.borrowDate, payload.returnDate, editing?.id);
  const availItem = availList.find((a) => a.id === item.id);
  const qty = Number(payload.quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    return { ok: false, field: 'quantity', error: '借用數量至少為 1。' };
  }
  if (!availItem || qty > availItem.availableStock) {
    return {
      ok: false,
      field: 'quantity',
      error: `所選日期區間內僅剩 ${availItem?.availableStock ?? 0} 件可借。`,
    };
  }

  const purpose = (payload.purposeText || '').trim();
  if (!purpose) {
    return { ok: false, field: 'purposeText', error: '請填寫借用用途。' };
  }

  let record: BookingRecord;
  if (editing) {
    record = {
      ...editing,
      equipmentId: item.id,
      quantity: qty,
      borrowDate: payload.borrowDate,
      returnDate: payload.returnDate,
      purposeText: purpose.slice(0, 120),
      notes: (payload.notes || '').trim().slice(0, 300),
      status: '審核中',
      rejectReason: undefined,
      updatedAt: `${FIXED_NOW_DATE}T14:00:00`,
    };
    store.bookings = store.bookings.map((b) => (b.id === record.id ? record : b));
  } else {
    store.seq += 1;
    record = {
      id: `bk-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      refNo: makeRefNo('equipment', payload.borrowDate, store.seq),
      type: 'equipment',
      ownerId: user.studentId,
      ownerName: user.name,
      status: '審核中',
      createdAt: `${FIXED_NOW_DATE}T14:00:${String(store.seq % 60).padStart(2, '0')}`,
      updatedAt: `${FIXED_NOW_DATE}T14:00:${String(store.seq % 60).padStart(2, '0')}`,
      equipmentId: item.id,
      quantity: qty,
      borrowDate: payload.borrowDate,
      returnDate: payload.returnDate,
      purposeText: purpose.slice(0, 120),
      notes: (payload.notes || '').trim().slice(0, 300),
    };
    store.bookings = [record, ...store.bookings];
  }

  writeStore(store);
  return { ok: true, booking: record };
}

export function cancelUserBooking(
  user: PublicUser,
  bookingId: string
): { ok: boolean; error?: string; booking?: BookingRecord } {
  const store = readStore();
  const target = store.bookings.find((b) => b.id === bookingId);
  if (!target || target.ownerId !== user.studentId || target.isHiddenOther) {
    return { ok: false, error: '找不到此筆申請或無操作權限。' };
  }
  if (!['審核中', '已核准待領取'].includes(target.status)) {
    return { ok: false, error: '只有「審核中」或「已核准待領取」的申請可以取消。' };
  }
  const updated: BookingRecord = {
    ...target,
    status: '已取消',
    updatedAt: `${FIXED_NOW_DATE}T14:00:00`,
  };
  store.bookings = store.bookings.map((b) => (b.id === bookingId ? updated : b));
  writeStore(store);
  return { ok: true, booking: updated };
}

export function applyReviewAction(
  user: PublicUser,
  bookingId: string,
  action: 'approve' | 'reject' | 'pickup' | 'return',
  rejectReason?: string
): { ok: boolean; error?: string; booking?: BookingRecord } {
  const store = readStore();
  const target = store.bookings.find((b) => b.id === bookingId);
  if (!target || target.ownerId !== user.studentId || target.isHiddenOther) {
    return { ok: false, error: '找不到此筆測試申請。' };
  }

  let nextStatus: BookingStatus = target.status;
  let nextReason = target.rejectReason;

  if (action === 'approve') {
    if (target.status !== '審核中') return { ok: false, error: '僅能核准「審核中」的申請。' };
    nextStatus = '已核准待領取';
    nextReason = undefined;
  } else if (action === 'reject') {
    if (!['審核中', '已核准待領取'].includes(target.status)) {
      return { ok: false, error: '目前狀態無法退回。' };
    }
    const reason = (rejectReason || '').trim();
    if (!reason) return { ok: false, error: '退回時請填寫退回原因。' };
    nextStatus = '已退回';
    nextReason = reason.slice(0, 200);
  } else if (action === 'pickup') {
    if (target.status !== '已核准待領取') return { ok: false, error: '僅能將「已核准待領取」標記為已領取。' };
    nextStatus = '使用中';
  } else if (action === 'return') {
    if (target.status !== '使用中') return { ok: false, error: '僅能將「使用中」標記為已歸還。' };
    nextStatus = '已完成';
  }

  const updated: BookingRecord = {
    ...target,
    status: nextStatus,
    rejectReason: nextReason,
    updatedAt: `${FIXED_NOW_DATE}T14:00:00`,
  };
  store.bookings = store.bookings.map((b) => (b.id === bookingId ? updated : b));
  writeStore(store);
  return { ok: true, booking: updated };
}

// ---------------- Admin Console Auth, Operations & CSV Export ----------------

export function getAdminAuthConfigStatus(): Pick<AdminAuthStatus, 'configured' | 'source'> {
  const envCode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envCode.length > 0) {
    return { configured: true, source: 'env' };
  }
  const store = readStore();
  if (store.adminAuth?.passwordHash && store.adminAuth?.salt) {
    return { configured: true, source: 'claimed' };
  }
  return { configured: false, source: 'unconfigured' };
}

export function setupInitialAdminPasscode(
  passcode: string
): { ok: boolean; error?: string } {
  const envCode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envCode.length > 0) {
    return { ok: false, error: '系統已透過環境變數設定管理員通行碼，無法重複初始化。' };
  }
  const trimmed = passcode.trim();
  if (trimmed.length < 6) {
    return { ok: false, error: '管理員通行碼長度至少需 6 個字元。' };
  }
  if (trimmed.length > 128) {
    return { ok: false, error: '管理員通行碼長度過長。' };
  }
  const store = readStore();
  if (store.adminAuth?.passwordHash && store.adminAuth?.salt) {
    return { ok: false, error: '管理員通行碼已完成初始化設定，請直接登入。' };
  }
  const salt = crypto.randomBytes(16).toString('hex');
  store.adminAuth = {
    salt,
    passwordHash: hashPassword(trimmed, salt),
    claimedAt: `${FIXED_NOW_DATE}T14:00:00`,
  };
  writeStore(store);
  return { ok: true };
}

export function verifyAdminPasscode(passcode: string): boolean {
  const trimmed = passcode.trim();
  if (!trimmed) return false;

  const envCode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envCode.length > 0) {
    const candidateHash = crypto.createHash('sha256').update(trimmed, 'utf8').digest();
    const expectedHash = crypto.createHash('sha256').update(envCode, 'utf8').digest();
    return crypto.timingSafeEqual(candidateHash, expectedHash);
  }

  const store = readStore();
  if (!store.adminAuth?.salt || !store.adminAuth?.passwordHash) {
    return false;
  }
  const candidate = hashPassword(trimmed, store.adminAuth.salt);
  const aBuf = Buffer.from(candidate, 'hex');
  const bBuf = Buffer.from(store.adminAuth.passwordHash, 'hex');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function adminReviewBooking(
  bookingId: string,
  action: 'approve' | 'reject' | 'pickup' | 'return',
  rejectReason?: string
): { ok: boolean; error?: string; booking?: BookingRecord } {
  const store = readStore();
  const target = store.bookings.find((b) => b.id === bookingId);
  if (!target) {
    return { ok: false, error: '找不到指定的借用申請紀錄。' };
  }

  let nextStatus: BookingStatus = target.status;
  let nextReason = target.rejectReason;

  if (action === 'approve') {
    if (target.status !== '審核中') return { ok: false, error: '僅能核准「審核中」的申請。' };
    nextStatus = '已核准待領取';
    nextReason = undefined;
  } else if (action === 'reject') {
    if (!['審核中', '已核准待領取'].includes(target.status)) {
      return { ok: false, error: '目前狀態無法退回。' };
    }
    const reason = (rejectReason || '').trim();
    if (!reason) return { ok: false, error: '退回時請填寫退回原因。' };
    nextStatus = '已退回';
    nextReason = reason.slice(0, 200);
  } else if (action === 'pickup') {
    if (target.status !== '已核准待領取') return { ok: false, error: '僅能將「已核准待領取」標記為使用中。' };
    nextStatus = '使用中';
  } else if (action === 'return') {
    if (target.status !== '使用中') return { ok: false, error: '僅能將「使用中」標記為已完成。' };
    nextStatus = '已完成';
  }

  const updated: BookingRecord = {
    ...target,
    status: nextStatus,
    rejectReason: nextReason,
    updatedAt: `${FIXED_NOW_DATE}T14:00:00`,
  };
  store.bookings = store.bookings.map((b) => (b.id === bookingId ? updated : b));
  writeStore(store);
  return { ok: true, booking: updated };
}

export function adminCancelBooking(
  bookingId: string
): { ok: boolean; error?: string; booking?: BookingRecord } {
  const store = readStore();
  const target = store.bookings.find((b) => b.id === bookingId);
  if (!target) {
    return { ok: false, error: '找不到指定的借用申請紀錄。' };
  }
  if (!['審核中', '已核准待領取'].includes(target.status)) {
    return { ok: false, error: '僅能取消「審核中」或「已核准待領取」的申請。' };
  }
  const updated: BookingRecord = {
    ...target,
    status: '已取消',
    updatedAt: `${FIXED_NOW_DATE}T14:00:00`,
  };
  store.bookings = store.bookings.map((b) => (b.id === bookingId ? updated : b));
  writeStore(store);
  return { ok: true, booking: updated };
}

export function filterBookingsForAdmin(
  bookings: BookingRecord[],
  filter: AdminBookingFilter
): BookingRecord[] {
  const q = (filter.q || '').trim().toLowerCase();
  const dateFrom = filter.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(filter.dateFrom) ? filter.dateFrom : '';
  const dateTo = filter.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(filter.dateTo) ? filter.dateTo : '';
  const includeSeeded = filter.includeSeeded !== false;

  return bookings.filter((b) => {
    if (!includeSeeded && b.isHiddenOther) return false;
    if (filter.type && filter.type !== 'all' && b.type !== filter.type) return false;
    if (filter.status && filter.status !== 'all' && b.status !== filter.status) return false;

    const startDate = b.type === 'room' ? b.date || '' : b.borrowDate || '';
    const endDate = b.type === 'room' ? b.date || '' : b.returnDate || startDate;
    if (dateFrom && endDate && endDate < dateFrom) return false;
    if (dateTo && startDate && startDate > dateTo) return false;

    if (q) {
      const equipName =
        b.type === 'equipment'
          ? EQUIPMENT_LIST.find((e) => e.id === b.equipmentId)?.name || b.equipmentId || ''
          : '';
      const roomName =
        b.type === 'room'
          ? ROOMS.find((r) => r.code === b.roomCode)?.displayName || b.roomCode || ''
          : '';
      const haystack = [
        b.refNo,
        b.ownerName,
        b.ownerId,
        roomName,
        equipName,
        b.projectTitle || '',
        b.purposeCategory || '',
        b.purposeText || '',
        b.advisor || '',
        b.notes || '',
        b.rejectReason || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function getAdminOverview(): AdminOverviewResponse {
  const bookings = listAllBookings();

  const summary = {
    totalBookings: bookings.length,
    pendingCount: bookings.filter((b) => b.status === '審核中').length,
    approvedCount: bookings.filter((b) => b.status === '已核准待領取').length,
    inUseCount: bookings.filter((b) => b.status === '使用中').length,
    completedCount: bookings.filter((b) => b.status === '已完成').length,
    returnedCount: bookings.filter((b) => b.status === '已退回').length,
    cancelledCount: bookings.filter((b) => b.status === '已取消').length,
    roomBookingsCount: bookings.filter((b) => b.type === 'room').length,
    equipmentBookingsCount: bookings.filter((b) => b.type === 'equipment').length,
  };

  const equipmentSnapshot = EQUIPMENT_LIST.map((item) => {
    let activeBorrowed = 0;
    for (const b of bookings) {
      if (b.type !== 'equipment' || b.equipmentId !== item.id) continue;
      if (!ACTIVE_OCCUPYING_STATUSES.has(b.status)) continue;
      activeBorrowed += b.quantity ?? 0;
    }
    return {
      id: item.id,
      name: item.name,
      totalStock: item.totalStock,
      activeBorrowed,
      remaining: Math.max(0, item.totalStock - activeBorrowed),
      restrictionLabel: item.restrictionLabel,
    };
  });

  const roomUtilizationToday = ROOMS.map((room) => {
    let classHours = 0;
    let bookedHours = 0;
    let pendingHours = 0;
    let availableHours = 0;

    for (const hour of HOURS) {
      const cls = CLASS_BLOCKS.find(
        (c) =>
          c.roomCode === room.code &&
          c.date === FIXED_NOW_DATE &&
          hour >= c.startHour &&
          hour < c.endHour
      );
      if (cls) {
        classHours += 1;
        continue;
      }
      const hit = bookings.find(
        (b) =>
          b.type === 'room' &&
          b.roomCode === room.code &&
          b.date === FIXED_NOW_DATE &&
          ACTIVE_OCCUPYING_STATUSES.has(b.status) &&
          b.startHour !== undefined &&
          b.endHour !== undefined &&
          hour >= b.startHour &&
          hour < b.endHour
      );
      if (hit) {
        if (hit.status === '審核中') pendingHours += 1;
        else bookedHours += 1;
        continue;
      }
      if (!isSlotInPast(FIXED_NOW_DATE, hour)) {
        availableHours += 1;
      }
    }

    return {
      roomCode: room.code,
      name: room.name,
      floor: room.floor,
      classHours,
      bookedHours,
      pendingHours,
      availableHours,
    };
  });

  const sortedBookings = [...bookings].sort((a, b) =>
    (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)
  );

  return {
    summary,
    bookings: sortedBookings,
    equipmentSnapshot,
    roomUtilizationToday,
  };
}

// Neutralize CSV formula injection (Excel / Google Sheets) and apply RFC-4180 quoting
function escapeCsvCell(raw: unknown): string {
  let str = raw === undefined || raw === null ? '' : String(raw);
  str = str.replace(/\r\n|\r|\n/g, ' ');
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildCsvFromBookings(bookings: BookingRecord[]): string {
  const headers = [
    '申請編號',
    '類別',
    '狀態',
    '申請人姓名',
    '學號',
    '教室或器材',
    '日期或借用日',
    '結束或歸還日',
    '時段',
    '數量或人數',
    '用途分類或說明',
    '課程或專題名稱',
    '指導老師',
    '假日紙本簽核',
    '備註',
    '退回原因',
    '建立時間',
    '更新時間',
    '資料來源',
  ];

  const lines: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const b of bookings) {
    const isRoom = b.type === 'room';
    const targetName = isRoom
      ? ROOMS.find((r) => r.code === b.roomCode)?.displayName || b.roomCode || ''
      : EQUIPMENT_LIST.find((e) => e.id === b.equipmentId)?.name || b.equipmentId || '';
    const startDate = isRoom ? b.date || '' : b.borrowDate || '';
    const endDate = isRoom ? b.date || '' : b.returnDate || '';
    const timeRange =
      isRoom && b.startHour !== undefined && b.endHour !== undefined
        ? `${String(b.startHour).padStart(2, '0')}:00–${String(b.endHour).padStart(2, '0')}:00`
        : '';
    const qtyOrCount = isRoom
      ? b.headcount !== undefined
        ? `${b.headcount} 人`
        : ''
      : b.quantity !== undefined
        ? `${b.quantity} 件`
        : '';
    const purpose = isRoom ? b.purposeCategory || '' : b.purposeText || '';
    const row = [
      b.refNo,
      isRoom ? '教室' : '器材',
      b.status,
      b.ownerName,
      b.ownerId,
      targetName,
      startDate,
      endDate,
      timeRange,
      qtyOrCount,
      purpose,
      isRoom ? b.projectTitle || '' : '',
      isRoom ? b.advisor || '' : '',
      b.isWeekendPaperNotice ? '需三方紙本簽核' : '',
      b.notes || '',
      b.rejectReason || '',
      b.createdAt,
      b.updatedAt,
      b.isHiddenOther ? '示範其他紀錄' : '前台申請',
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  // UTF-8 BOM ensures Traditional Chinese renders properly in Microsoft Excel
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

// ---------------- Silent & Admin Usability Testing Sessions ----------------

function normalizeParticipantId(raw: string): string {
  return raw.trim().replace(/\s+/g, '-').slice(0, 64);
}

function isValidWallDate(dateStr: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

function clampDurationSeconds(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Number(Math.max(0, Math.min(86400, n)).toFixed(2));
}

function ensureSessionMap(store: StoreFile): Record<string, UsabilitySession> {
  if (!store.usabilitySessions || typeof store.usabilitySessions !== 'object') {
    store.usabilitySessions = {};
  }
  return store.usabilitySessions;
}

function refreshSessionEndTimestamp(session: UsabilitySession): void {
  const allResolved = session.tasks.every(
    (t) => t.status === 'completed' || t.status === 'aborted'
  );
  if (allResolved) {
    if (!session.experimentEndedAt) {
      session.experimentEndedAt = formatWallDateTime();
    }
  } else {
    session.experimentEndedAt = null;
  }
}

export function listUsabilitySessions(): UsabilitySessionsResponse {
  const store = readStore();
  const map = store.usabilitySessions || {};
  const sessions = Object.values(map).sort((a, b) =>
    (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)
  );
  const activeId =
    store.activeUsabilityParticipantId && map[store.activeUsabilityParticipantId]
      ? store.activeUsabilityParticipantId
      : null;
  return {
    activeParticipantId: activeId,
    sessions,
  };
}

export function getUsabilitySession(participantId: string): UsabilitySession | null {
  const key = normalizeParticipantId(participantId);
  if (!key) return null;
  const store = readStore();
  return store.usabilitySessions?.[key] || null;
}

export function createUsabilitySession(payload: {
  participantId: string;
  experimentDate?: string;
  notes?: string;
  setActive?: boolean;
}): { ok: boolean; error?: string; session?: UsabilitySession; activeParticipantId?: string | null } {
  const participantId = normalizeParticipantId(payload.participantId || '');
  if (!participantId) {
    return { ok: false, error: '請輸入受測者編號（例如 P001）。' };
  }
  const store = readStore();
  const map = ensureSessionMap(store);
  if (map[participantId]) {
    return { ok: false, error: `受測者編號「${participantId}」已存在，請改用其他編號或直接載入既有紀錄。` };
  }
  const nowStr = formatWallDateTime();
  const experimentDate =
    payload.experimentDate && isValidWallDate(payload.experimentDate)
      ? payload.experimentDate
      : getTodayWallDate();

  const session: UsabilitySession = {
    participantId,
    studentId: null,
    experimentDate,
    notes: String(payload.notes || '').trim().slice(0, 500),
    createdAt: nowStr,
    updatedAt: nowStr,
    experimentStartedAt: null,
    experimentEndedAt: null,
    exportedAt: null,
    autoCreated: false,
    tasks: createInitialUsabilityTasks(),
  };

  map[participantId] = session;
  if (payload.setActive !== false) {
    store.activeUsabilityParticipantId = participantId;
  }
  writeStore(store);
  return {
    ok: true,
    session,
    activeParticipantId: store.activeUsabilityParticipantId ?? null,
  };
}

export function setActiveUsabilityParticipant(
  participantId: string | null
): { ok: boolean; error?: string; activeParticipantId?: string | null } {
  const store = readStore();
  const map = ensureSessionMap(store);
  if (participantId === null || participantId === '') {
    store.activeUsabilityParticipantId = null;
    writeStore(store);
    return { ok: true, activeParticipantId: null };
  }
  const key = normalizeParticipantId(participantId);
  if (!map[key]) {
    return { ok: false, error: '找不到指定的受測者紀錄。' };
  }
  store.activeUsabilityParticipantId = key;
  writeStore(store);
  return { ok: true, activeParticipantId: key };
}

export function recordSilentUsabilityEvent(
  studentId: string,
  payload: {
    taskId?: string;
    action?: string;
    durationSeconds?: number;
    wallStartMs?: number;
    wallEndMs?: number;
  }
): void {
  if (!payload.taskId || !USABILITY_TASK_ID_SET.has(payload.taskId)) return;
  if (payload.action !== 'start' && payload.action !== 'complete') return;

  const taskId = payload.taskId as UsabilityTaskId;
  const store = readStore();
  const map = ensureSessionMap(store);
  const nowDate = new Date();
  const nowStr = formatWallDateTime(nowDate);
  const today = getTodayWallDate(nowDate);

  let targetId =
    store.activeUsabilityParticipantId && map[store.activeUsabilityParticipantId]
      ? store.activeUsabilityParticipantId
      : null;

  if (!targetId) {
    const safeStudent = normalizeParticipantId(studentId) || 'student';
    targetId = `AUTO-${safeStudent}-${today}`;
    if (!map[targetId]) {
      map[targetId] = {
        participantId: targetId,
        studentId,
        experimentDate: today,
        notes: '系統自動建立（後台未指定受測者編號）',
        createdAt: nowStr,
        updatedAt: nowStr,
        experimentStartedAt: nowStr,
        experimentEndedAt: null,
        exportedAt: null,
        autoCreated: true,
        tasks: createInitialUsabilityTasks(),
      };
    }
  }

  const session = map[targetId];
  const task = session.tasks.find((t) => t.id === taskId);
  if (!task) return;

  // Never overwrite manual admin recordings or finalized tasks
  if (task.source === 'manual') return;
  if (task.status === 'completed' || task.status === 'aborted') return;

  if (!session.studentId) {
    session.studentId = studentId;
  }

  const wallStartDate =
    typeof payload.wallStartMs === 'number' && Number.isFinite(payload.wallStartMs)
      ? new Date(payload.wallStartMs)
      : nowDate;
  const wallEndDate =
    typeof payload.wallEndMs === 'number' && Number.isFinite(payload.wallEndMs)
      ? new Date(payload.wallEndMs)
      : nowDate;

  if (payload.action === 'start') {
    if (task.status === 'running') return;
    task.status = 'running';
    task.source = 'auto';
    task.startedAt = formatWallDateTime(wallStartDate);
    task.endedAt = null;
    task.durationSeconds = null;
    task.runningWallStartMs = wallStartDate.getTime();
    if (!session.experimentStartedAt) {
      session.experimentStartedAt = task.startedAt;
    }
  } else if (payload.action === 'complete') {
    const startMs =
      task.runningWallStartMs ??
      (typeof payload.wallStartMs === 'number' && Number.isFinite(payload.wallStartMs)
        ? payload.wallStartMs
        : wallEndDate.getTime());
    const fallbackSeconds = Math.max(0, (wallEndDate.getTime() - startMs) / 1000);
    task.status = 'completed';
    task.source = 'auto';
    task.durationSeconds = clampDurationSeconds(
      payload.durationSeconds !== undefined ? payload.durationSeconds : fallbackSeconds
    );
    task.startedAt = task.startedAt || formatWallDateTime(new Date(startMs));
    task.endedAt = formatWallDateTime(wallEndDate);
    task.runningWallStartMs = null;
    if (!session.experimentStartedAt) {
      session.experimentStartedAt = task.startedAt;
    }
    refreshSessionEndTimestamp(session);
  }

  session.updatedAt = nowStr;
  writeStore(store);
}

export function applyAdminUsabilityTaskAction(
  participantId: string,
  payload: {
    taskId?: string;
    action?: string;
    durationSeconds?: number;
    wallStartMs?: number;
    wallEndMs?: number;
  }
): { ok: boolean; error?: string; session?: UsabilitySession } {
  const key = normalizeParticipantId(participantId);
  if (!key) return { ok: false, error: '無效的受測者編號。' };
  if (!payload.taskId || !USABILITY_TASK_ID_SET.has(payload.taskId)) {
    return { ok: false, error: '無效的任務編號。' };
  }
  if (!['start', 'complete', 'abort', 'reset'].includes(payload.action || '')) {
    return { ok: false, error: '無效的計時操作。' };
  }

  const store = readStore();
  const map = ensureSessionMap(store);
  const session = map[key];
  if (!session) return { ok: false, error: '找不到指定的受測者紀錄。' };

  const task = session.tasks.find((t) => t.id === payload.taskId);
  if (!task) return { ok: false, error: '找不到指定的任務。' };

  const nowDate = new Date();
  const nowStr = formatWallDateTime(nowDate);
  const startDate =
    typeof payload.wallStartMs === 'number' && Number.isFinite(payload.wallStartMs)
      ? new Date(payload.wallStartMs)
      : nowDate;
  const endDate =
    typeof payload.wallEndMs === 'number' && Number.isFinite(payload.wallEndMs)
      ? new Date(payload.wallEndMs)
      : nowDate;

  if (payload.action === 'start') {
    task.status = 'running';
    task.source = 'manual';
    task.startedAt = formatWallDateTime(startDate);
    task.endedAt = null;
    task.durationSeconds = null;
    task.runningWallStartMs = startDate.getTime();
    if (!session.experimentStartedAt) {
      session.experimentStartedAt = task.startedAt;
    }
    session.experimentEndedAt = null;
  } else if (payload.action === 'complete') {
    if (task.status !== 'running' && task.runningWallStartMs === null) {
      return { ok: false, error: '請先點擊「開始計時」才能完成此任務。' };
    }
    const baseStartMs = task.runningWallStartMs ?? startDate.getTime();
    const fallbackSec = Math.max(0, (endDate.getTime() - baseStartMs) / 1000);
    task.status = 'completed';
    task.source = 'manual';
    task.durationSeconds = clampDurationSeconds(
      payload.durationSeconds !== undefined ? payload.durationSeconds : fallbackSec
    );
    task.startedAt = task.startedAt || formatWallDateTime(new Date(baseStartMs));
    task.endedAt = formatWallDateTime(endDate);
    task.runningWallStartMs = null;
    refreshSessionEndTimestamp(session);
  } else if (payload.action === 'abort') {
    task.status = 'aborted';
    task.source = 'manual';
    task.durationSeconds = null;
    task.startedAt = task.startedAt || formatWallDateTime(startDate);
    task.endedAt = formatWallDateTime(endDate);
    task.runningWallStartMs = null;
    refreshSessionEndTimestamp(session);
  } else if (payload.action === 'reset') {
    task.status = 'pending';
    task.source = 'none';
    task.durationSeconds = null;
    task.startedAt = null;
    task.endedAt = null;
    task.runningWallStartMs = null;
    session.experimentEndedAt = null;
  }

  session.updatedAt = nowStr;
  writeStore(store);
  return { ok: true, session };
}

export function deleteUsabilitySession(
  participantId: string
): { ok: boolean; error?: string; activeParticipantId?: string | null } {
  const key = normalizeParticipantId(participantId);
  const store = readStore();
  const map = ensureSessionMap(store);
  if (!map[key]) {
    return { ok: false, error: '找不到指定的受測者紀錄。' };
  }
  delete map[key];
  if (store.activeUsabilityParticipantId === key) {
    store.activeUsabilityParticipantId = null;
  }
  writeStore(store);
  return {
    ok: true,
    activeParticipantId: store.activeUsabilityParticipantId ?? null,
  };
}

export function exportUsabilitySessionTxt(
  participantId: string
): { ok: boolean; filename?: string; content?: string; error?: string } {
  const key = normalizeParticipantId(participantId);
  const store = readStore();
  const map = ensureSessionMap(store);
  const session = map[key];
  if (!session) {
    return { ok: false, error: '找不到指定的受測者紀錄。' };
  }
  const nowStr = formatWallDateTime();
  session.exportedAt = nowStr;
  session.updatedAt = nowStr;
  writeStore(store);
  return {
    ok: true,
    filename: buildUsabilityExportFilename(session),
    content: `\uFEFF${buildUsabilityTxtReport(session)}`,
  };
}
