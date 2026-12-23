import type {
  BookingRecord,
  ClassBlock,
  EquipmentInfo,
  PurposeCategory,
  RoomInfo,
  UserTrack,
} from '../types/booking';

/**
 * Fixed prototype clock: 2026-12-01 (Tuesday) 14:00.
 * Never use the browser or host OS clock anywhere in the app.
 */
export const FIXED_NOW_DATE = '2026-12-01';
export const FIXED_NOW_HOUR = 14;
export const FIXED_NOW_LABEL = '2026-12-01（週二）14:00';
export const MAX_DAYS_AHEAD = 30;
export const HOURS = Array.from({ length: 14 }, (_, i) => i + 8); // 8..21 (08:00–22:00)

export const PURPOSE_CATEGORIES: PurposeCategory[] = [
  '課程專題實作',
  '畢業設計製作',
  '作品拍攝',
  '小組討論',
  '評圖或發表',
  '其他',
];

export const ROOM_CATEGORY_LABELS: Record<string, string> = {
  all: '全部',
  general: '一般借用空間',
  photo: '攝影棚',
  meeting: '會議室',
  access_card: '需電子門禁卡',
};

/** Exact 8 rooms — do not add/remove or invent capacity/area/spec/certifications. */
export const ROOMS: RoomInfo[] = [
  {
    code: 'B01',
    name: '一般借用空間',
    displayName: 'B01 一般借用空間',
    floor: 'B1',
    category: 'general',
    pickupMethod: '核准後至系辦櫃台領取鑰匙',
    accentHex: '#A3AE9C',
  },
  {
    code: '103',
    name: '攝影棚',
    displayName: '103 攝影棚',
    floor: '1F',
    category: 'photo',
    pickupMethod: '核准後至系辦櫃台領取鑰匙',
    accentHex: '#A79DAB',
  },
  {
    code: '106',
    name: '會議室',
    displayName: '106 會議室',
    floor: '1F',
    category: 'meeting',
    pickupMethod: '核准後至系辦櫃台領取鑰匙',
    accentHex: '#CDB79E',
  },
  {
    code: '201',
    name: '電子門禁卡',
    displayName: '201 電子門禁卡',
    floor: '2F',
    category: 'access_card',
    pickupMethod: '借用此教室須至系辦領取電子門禁卡',
    accentHex: '#C9A9A0',
  },
  {
    code: '207',
    name: '一般借用空間',
    displayName: '207 一般借用空間',
    floor: '2F',
    category: 'general',
    pickupMethod: '核准後至系辦櫃台領取鑰匙',
    accentHex: '#A3AE9C',
  },
  {
    code: '301',
    name: '一般借用空間',
    displayName: '301 一般借用空間',
    floor: '3F',
    category: 'general',
    pickupMethod: '核准後至系辦櫃台領取鑰匙',
    accentHex: '#A3AE9C',
  },
  {
    code: '603',
    name: '一般借用空間',
    displayName: '603 一般借用空間',
    floor: '6F',
    category: 'general',
    pickupMethod: '核准後至系辦櫃台領取鑰匙',
    accentHex: '#A3AE9C',
  },
  {
    code: '703',
    name: '一般借用空間',
    displayName: '703 一般借用空間',
    floor: '7F',
    category: 'general',
    pickupMethod: '核准後至系辦櫃台領取鑰匙',
    accentHex: '#A3AE9C',
  },
];

/** Exact 15 equipment categories — exact quantities & restrictions. */
export const EQUIPMENT_LIST: EquipmentInfo[] = [
  { id: 'eq-1', name: '麥克風組', totalStock: 3, restriction: 'none', restrictionLabel: '無限制' },
  { id: 'eq-2', name: 'HDMI 線', totalStock: 5, restriction: 'none', restrictionLabel: '無限制' },
  { id: 'eq-3', name: '延長線', totalStock: 5, restriction: 'none', restrictionLabel: '無限制' },
  { id: 'eq-4', name: '響鈴', totalStock: 5, restriction: 'none', restrictionLabel: '無限制' },
  { id: 'eq-5', name: '推車', totalStock: 1, restriction: 'none', restrictionLabel: '無限制' },
  {
    id: 'eq-6',
    name: '隨行製圖桌',
    totalStock: 4,
    restriction: 'pending_check',
    restrictionLabel: '資格待確認',
  },
  { id: 'eq-7', name: '投影機', totalStock: 4, restriction: 'none', restrictionLabel: '無限制' },
  {
    id: 'eq-8',
    name: '產品組筆電',
    totalStock: 3,
    restriction: 'product_only',
    restrictionLabel: '限產品組',
  },
  {
    id: 'eq-9',
    name: '家室組筆電',
    totalStock: 3,
    restriction: 'furniture_only',
    restrictionLabel: '限家室組',
  },
  { id: 'eq-10', name: '雷射投影筆', totalStock: 10, restriction: 'none', restrictionLabel: '無限制' },
  { id: 'eq-11', name: '移動展板', totalStock: 5, restriction: 'none', restrictionLabel: '無限制' },
  { id: 'eq-12', name: '拖把', totalStock: 2, restriction: 'none', restrictionLabel: '無限制' },
  { id: 'eq-13', name: '掃把', totalStock: 3, restriction: 'none', restrictionLabel: '無限制' },
  {
    id: 'eq-14',
    name: '裁紙機',
    totalStock: 1,
    restriction: 'pending_check',
    restrictionLabel: '資格待確認',
  },
  {
    id: 'eq-15',
    name: '護貝機',
    totalStock: 1,
    restriction: 'pending_check',
    restrictionLabel: '資格待確認',
  },
];

/** Exact room booking rules from section 6. */
export const ROOM_RULES: { prefix: string; bold: string; suffix: string }[] = [
  { prefix: '只能申請今天起 ', bold: '30 天內', suffix: '的時段。' },
  { prefix: '每次申請限', bold: '同一間教室、同一天的連續時段', suffix: '。' },
  { prefix: '平日採', bold: '線上審核', suffix: '。' },
  {
    prefix: '假日須在',
    bold: '前一個上班日 16:00 前',
    suffix: '，完成職員、負責教師、系主任三方紙本簽核，並送交系辦核對。',
  },
  {
    prefix: '核准後至系辦櫃台領取',
    bold: '教室鑰匙',
    suffix: '；201 為領取電子門禁卡。',
  },
];

/** Exact class schedules from section 7. */
export const CLASS_BLOCKS: ClassBlock[] = [
  { roomCode: 'B01', date: '2026-12-01', startHour: 13, endHour: 15, label: '課程使用' },
  { roomCode: '103', date: '2026-12-01', startHour: 13, endHour: 15, label: '課程使用' },
  { roomCode: '201', date: '2026-12-01', startHour: 8, endHour: 12, label: '課程使用' },
  { roomCode: '207', date: '2026-12-01', startHour: 8, endHour: 10, label: '課程使用' },
  { roomCode: '301', date: '2026-12-01', startHour: 8, endHour: 10, label: '課程使用' },
  { roomCode: '603', date: '2026-12-01', startHour: 8, endHour: 10, label: '課程使用' },
  { roomCode: '703', date: '2026-12-01', startHour: 8, endHour: 10, label: '課程使用' },
  { roomCode: '301', date: '2026-12-04', startHour: 14, endHour: 16, label: '課程使用' },
];

export function createSeedBookings(): BookingRecord[] {
  return [
    // 林知行 (114588011) — 6 exact seeded records
    {
      id: 'bk-lin-1',
      refNo: 'RM-261202-01',
      type: 'room',
      ownerId: '114588011',
      ownerName: '林知行',
      status: '審核中',
      createdAt: '2026-12-01T11:20:00',
      updatedAt: '2026-12-01T11:20:00',
      roomCode: '106',
      date: '2026-12-02',
      startHour: 13,
      endHour: 15,
      headcount: 4,
      purposeCategory: '小組討論',
      projectTitle: '專題小組討論',
      advisor: '',
      notes: '',
    },
    {
      id: 'bk-lin-2',
      refNo: 'RM-261203-02',
      type: 'room',
      ownerId: '114588011',
      ownerName: '林知行',
      status: '已核准待領取',
      createdAt: '2026-11-30T15:10:00',
      updatedAt: '2026-12-01T09:30:00',
      roomCode: '103',
      date: '2026-12-03',
      startHour: 10,
      endHour: 13,
      headcount: 2,
      purposeCategory: '作品拍攝',
      projectTitle: '作品集拍攝',
      advisor: '',
      notes: '',
    },
    {
      id: 'bk-lin-3',
      refNo: 'RM-261204-03',
      type: 'room',
      ownerId: '114588011',
      ownerName: '林知行',
      status: '已退回',
      createdAt: '2026-11-29T16:00:00',
      updatedAt: '2026-11-30T10:15:00',
      roomCode: '301',
      date: '2026-12-04',
      startHour: 14,
      endHour: 16,
      headcount: 10,
      purposeCategory: '評圖或發表',
      projectTitle: '專題發表練習',
      advisor: '',
      notes: '',
      rejectReason: '該時段臨時安排課程，請改選其他時段',
    },
    {
      id: 'bk-lin-4',
      refNo: 'RM-261126-04',
      type: 'room',
      ownerId: '114588011',
      ownerName: '林知行',
      status: '已完成',
      createdAt: '2026-11-24T13:00:00',
      updatedAt: '2026-11-26T17:10:00',
      roomCode: '207',
      date: '2026-11-26',
      startHour: 14,
      endHour: 17,
      headcount: 3,
      purposeCategory: '小組討論',
      projectTitle: '草模討論',
      advisor: '',
      notes: '',
    },
    {
      id: 'bk-lin-5',
      refNo: 'EQ-261202-05',
      type: 'equipment',
      ownerId: '114588011',
      ownerName: '林知行',
      status: '已核准待領取',
      createdAt: '2026-11-30T14:40:00',
      updatedAt: '2026-12-01T10:00:00',
      equipmentId: 'eq-7',
      quantity: 1,
      borrowDate: '2026-12-02',
      returnDate: '2026-12-02',
      purposeText: '課堂簡報',
      notes: '',
    },
    {
      id: 'bk-lin-6',
      refNo: 'EQ-261124-06',
      type: 'equipment',
      ownerId: '114588011',
      ownerName: '林知行',
      status: '已完成',
      createdAt: '2026-11-22T09:15:00',
      updatedAt: '2026-11-25T16:40:00',
      equipmentId: 'eq-2',
      quantity: 1,
      borrowDate: '2026-11-24',
      returnDate: '2026-11-25',
      purposeText: '課堂簡報',
      notes: '',
    },
    // 其他人的借用 (anonymized — never expose PII!)
    {
      id: 'bk-other-1',
      refNo: 'RM-261202-91',
      type: 'room',
      ownerId: 'other-user',
      ownerName: '其他使用者',
      status: '審核中',
      createdAt: '2026-11-30T11:00:00',
      updatedAt: '2026-11-30T11:00:00',
      isHiddenOther: true,
      roomCode: '603',
      date: '2026-12-02',
      startHour: 10,
      endHour: 12,
      headcount: 5,
      purposeCategory: '小組討論',
      projectTitle: '小組討論',
    },
    {
      id: 'bk-other-2',
      refNo: 'RM-261203-92',
      type: 'room',
      ownerId: 'other-user',
      ownerName: '其他使用者',
      status: '已核准待領取',
      createdAt: '2026-11-29T13:20:00',
      updatedAt: '2026-11-30T09:00:00',
      isHiddenOther: true,
      roomCode: 'B01',
      date: '2026-12-03',
      startHour: 13,
      endHour: 17,
      headcount: 6,
      purposeCategory: '畢業設計製作',
      projectTitle: '畢業設計製作',
    },
    {
      id: 'bk-other-3',
      refNo: 'EQ-261202-93',
      type: 'equipment',
      ownerId: 'other-user',
      ownerName: '其他使用者',
      status: '已核准待領取',
      createdAt: '2026-11-29T10:00:00',
      updatedAt: '2026-11-30T09:00:00',
      isHiddenOther: true,
      equipmentId: 'eq-1', // 麥克風組 ×3 → full on 12/02–12/03!
      quantity: 3,
      borrowDate: '2026-12-02',
      returnDate: '2026-12-03',
      purposeText: '活動使用',
    },
    {
      id: 'bk-other-4',
      refNo: 'EQ-261201-94',
      type: 'equipment',
      ownerId: 'other-user',
      ownerName: '其他使用者',
      status: '使用中',
      createdAt: '2026-11-28T16:30:00',
      updatedAt: '2026-12-01T08:40:00',
      isHiddenOther: true,
      equipmentId: 'eq-11', // 移動展板 ×2 → 12/01–12/04
      quantity: 2,
      borrowDate: '2026-12-01',
      returnDate: '2026-12-04',
      purposeText: '作品展示',
    },
  ];
}

// Date utilities anchored on FIXED_NOW_DATE
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function diffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  const ta = Date.UTC(ay, am - 1, ad);
  const tb = Date.UTC(by, bm - 1, bd);
  return Math.round((ta - tb) / 86400000);
}

export function getWeekdayIndex(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function getWeekdayZh(dateStr: string): string {
  const map = ['日', '一', '二', '三', '四', '五', '六'];
  return map[getWeekdayIndex(dateStr)] || '';
}

export function isWeekend(dateStr: string): boolean {
  const idx = getWeekdayIndex(dateStr);
  return idx === 0 || idx === 6;
}

export function isDateInAllowedRange(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const delta = diffDays(dateStr, FIXED_NOW_DATE);
  return delta >= 0 && delta <= MAX_DAYS_AHEAD;
}

export function isSlotInPast(dateStr: string, hour: number): boolean {
  const delta = diffDays(dateStr, FIXED_NOW_DATE);
  if (delta < 0) return true;
  if (delta === 0 && hour < FIXED_NOW_HOUR) return true;
  return false;
}

export function formatShortDate(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  if (!m || !d) return dateStr;
  return `${m}/${d}`;
}

export function formatDateWithWeekday(dateStr: string): string {
  return `${formatShortDate(dateStr)}（${getWeekdayZh(dateStr)}）`;
}

export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

export function formatHourRange(startHour: number, endHour: number): string {
  return `${formatHour(startHour)}–${formatHour(endHour)}`;
}

export function getNextSevenDays(startDate = FIXED_NOW_DATE): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(startDate, i));
}

export function maxAllowedDate(): string {
  return addDays(FIXED_NOW_DATE, MAX_DAYS_AHEAD);
}

export function isEquipmentEligible(
  restriction: EquipmentInfo['restriction'],
  track: UserTrack
): { eligible: boolean; reason?: string } {
  if (restriction === 'product_only' && track !== '產品組') {
    return { eligible: false, reason: '此器材限產品組學生申請，您目前的組別為家室組。' };
  }
  if (restriction === 'furniture_only' && track !== '家室組') {
    return { eligible: false, reason: '此器材限家室組學生申請，您目前的組別為產品組。' };
  }
  return { eligible: true };
}

export function dateRangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}
