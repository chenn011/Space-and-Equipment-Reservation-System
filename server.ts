import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import {
  adminCancelBooking,
  adminReviewBooking,
  applyAdminUsabilityTaskAction,
  applyReviewAction,
  buildCsvFromBookings,
  cancelUserBooking,
  createEquipmentBooking,
  createRoomBooking,
  createUsabilitySession,
  deleteUsabilitySession,
  exportUsabilitySessionTxt,
  filterBookingsForAdmin,
  getAdminAuthConfigStatus,
  getAdminOverview,
  getEquipmentAvailability,
  getPublicUserById,
  getRoomDayCells,
  listAllBookings,
  listUsabilitySessions,
  listUserBookings,
  recordSilentUsabilityEvent,
  resetDemoStore,
  setActiveUsabilityParticipant,
  setupInitialAdminPasscode,
  verifyAdminPasscode,
  verifyCredentials,
} from './src/server/db.ts';
import {
  EQUIPMENT_LIST,
  FIXED_NOW_DATE,
  FIXED_NOW_HOUR,
  FIXED_NOW_LABEL,
  getNextSevenDays,
  ROOMS,
  ROOM_RULES,
} from './src/shared/catalog.ts';
import type { AdminBookingFilter, BookingStatus, PublicUser } from './src/types/booking.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Shared server-side Gemini client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Fast no-thinking model for lowest latency on Q&A, recommendation, and drafting
const GEMINI_FAST_MODEL = 'gemini-3.5-flash-lite';

// In-memory session maps (session cookies are session-scoped — expire when tab/browser closes)
const SESSION_COOKIE = 'id_booking_sid';
const ADMIN_SESSION_COOKIE = 'id_booking_admin_sid';
const sessions = new Map<string, { studentId: string; createdAt: number }>();
const adminSessions = new Map<string, { createdAt: number }>();

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    out[key] = val;
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') return proto.split(',')[0].trim() === 'https';
  return req.secure;
}

function buildCookieHeader(req: Request, name: string, value: string, maxAge?: number): string {
  const secure = isHttpsRequest(req);
  const attrs = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    ...(maxAge !== undefined ? [`Max-Age=${maxAge}`] : []),
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    attrs.push('Secure', 'Partitioned');
  }
  return attrs.join('; ');
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  res.append('Set-Cookie', buildCookieHeader(req, SESSION_COOKIE, token));
}

function clearSessionCookie(req: Request, res: Response): void {
  res.append('Set-Cookie', buildCookieHeader(req, SESSION_COOKIE, '', 0));
}

function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  res.append('Set-Cookie', buildCookieHeader(req, ADMIN_SESSION_COOKIE, token));
}

function clearAdminSessionCookie(req: Request, res: Response): void {
  res.append('Set-Cookie', buildCookieHeader(req, ADMIN_SESSION_COOKIE, '', 0));
}

interface AuthedRequest extends Request {
  user?: PublicUser;
  sessionToken?: string;
  isAdmin?: boolean;
  adminSessionToken?: string;
}

function getValidAdminToken(req: Request): string | null {
  const cookies = parseCookies(req);
  const token = cookies[ADMIN_SESSION_COOKIE];
  if (!token) return null;
  return adminSessions.has(token) ? token : null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) {
    res.status(401).json({ error: '尚未登入，請先登入系統。' });
    return;
  }
  const sess = sessions.get(token);
  if (!sess) {
    res.status(401).json({ error: '登入工作階段已失效，請重新登入。' });
    return;
  }
  const user = getPublicUserById(sess.studentId);
  if (!user) {
    sessions.delete(token);
    res.status(401).json({ error: '帳號不存在，請重新登入。' });
    return;
  }
  req.user = user;
  req.sessionToken = token;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getValidAdminToken(req);
  if (!token) {
    res.status(401).json({ error: '尚未驗證管理員身分，請先登入管理後台。' });
    return;
  }
  req.isAdmin = true;
  req.adminSessionToken = token;
  next();
}

function requireAuthOrAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const adminToken = getValidAdminToken(req);
  if (adminToken) {
    req.isAdmin = true;
    req.adminSessionToken = adminToken;
    next();
    return;
  }
  requireAuth(req, res, next);
}

function requireCsrfHeader(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith !== 'NTUT-ID-Booking') {
    res.status(403).json({ error: '無效的請求來源。' });
    return;
  }
  next();
}

function extractGeminiErrorMessage(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message: '尚未設定 GEMINI_API_KEY，請於 Settings > Secrets 中設定後再試。',
    };
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(msg)) {
    return {
      status: 502,
      message: 'AI 服務金鑰無效或無權限，請於 Settings > Secrets 檢查 GEMINI_API_KEY。',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return {
      status: 429,
      message: 'AI 服務目前超過用量上限，請稍後再試或檢查 Settings > Secrets 金鑰額度。',
    };
  }
  return {
    status: 500,
    message: `AI 服務暫時無法回應：${msg.slice(0, 120)}`,
  };
}

// ---------------- Auth routes ----------------
app.get('/api/auth/me', (req: AuthedRequest, res: Response) => {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) {
    res.json({ user: null });
    return;
  }
  const sess = sessions.get(token);
  if (!sess) {
    res.json({ user: null });
    return;
  }
  const user = getPublicUserById(sess.studentId);
  res.json({ user });
});

app.post('/api/auth/login', requireCsrfHeader, (req: Request, res: Response) => {
  const { studentId, password } = req.body ?? {};
  if (typeof studentId !== 'string' || !studentId.trim()) {
    res.status(400).json({ field: 'studentId', error: '請輸入學號' });
    return;
  }
  if (typeof password !== 'string' || !password) {
    res.status(400).json({ field: 'password', error: '請輸入密碼' });
    return;
  }
  const user = verifyCredentials(studentId, password);
  if (!user) {
    res.status(401).json({ field: 'credentials', error: '學號或密碼不正確，請使用下方的測試帳號' });
    return;
  }
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { studentId: user.studentId, createdAt: Date.now() });
  setSessionCookie(req, res, token);
  res.json({ user });
});

app.post('/api/auth/logout', requireCsrfHeader, (req: AuthedRequest, res: Response) => {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (token) sessions.delete(token);
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

// ---------------- Rooms & Availability ----------------
app.get('/api/availability/all', requireAuth, (req: AuthedRequest, res: Response) => {
  const date = typeof req.query.date === 'string' ? req.query.date : FIXED_NOW_DATE;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: '日期格式不正確。' });
    return;
  }
  const excludeId = typeof req.query.excludeId === 'string' ? req.query.excludeId : undefined;
  const rooms = ROOMS.map((r) => ({
    roomCode: r.code,
    cells: getRoomDayCells(r.code, date, req.user!.studentId, excludeId),
  }));
  res.json({ date, rooms });
});

app.get('/api/availability/room', requireAuth, (req: AuthedRequest, res: Response) => {
  const roomCode = typeof req.query.roomCode === 'string' ? req.query.roomCode : '';
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : FIXED_NOW_DATE;
  const excludeId = typeof req.query.excludeId === 'string' ? req.query.excludeId : undefined;
  if (!ROOMS.some((r) => r.code === roomCode)) {
    res.status(400).json({ error: '找不到指定的教室。' });
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    res.status(400).json({ error: '日期格式不正確。' });
    return;
  }
  const dates = getNextSevenDays(startDate);
  const days = dates.map((d) => ({
    date: d,
    cells: getRoomDayCells(roomCode, d, req.user!.studentId, excludeId),
  }));
  res.json({ roomCode, days });
});

app.get('/api/equipment', requireAuth, (req: AuthedRequest, res: Response) => {
  const borrowDate = typeof req.query.borrowDate === 'string' ? req.query.borrowDate : undefined;
  const returnDate = typeof req.query.returnDate === 'string' ? req.query.returnDate : undefined;
  const excludeId = typeof req.query.excludeId === 'string' ? req.query.excludeId : undefined;
  const items = getEquipmentAvailability(req.user!, borrowDate, returnDate, excludeId);
  res.json({ items });
});

// ---------------- Bookings CRUD ----------------
app.get('/api/bookings/mine', requireAuth, (req: AuthedRequest, res: Response) => {
  const bookings = listUserBookings(req.user!.studentId);
  res.json({ bookings });
});

app.post('/api/bookings/room', requireCsrfHeader, requireAuth, (req: AuthedRequest, res: Response) => {
  const result = createRoomBooking(req.user!, req.body ?? {});
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.status(201).json(result);
});

app.post('/api/bookings/equipment', requireCsrfHeader, requireAuth, (req: AuthedRequest, res: Response) => {
  const result = createEquipmentBooking(req.user!, req.body ?? {});
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.status(201).json(result);
});

app.post('/api/bookings/:id/cancel', requireCsrfHeader, requireAuth, (req: AuthedRequest, res: Response) => {
  const result = cancelUserBooking(req.user!, req.params.id);
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

app.post('/api/review/:id', requireCsrfHeader, requireAuth, (req: AuthedRequest, res: Response) => {
  const { action, rejectReason } = req.body ?? {};
  if (!['approve', 'reject', 'pickup', 'return'].includes(action)) {
    res.status(400).json({ error: '無效的審核操作。' });
    return;
  }
  const result = applyReviewAction(req.user!, req.params.id, action, rejectReason);
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

app.post('/api/reset', requireCsrfHeader, requireAuth, (_req: AuthedRequest, res: Response) => {
  resetDemoStore();
  res.json({ ok: true });
});

// ---------------- Admin Console Auth & Operations ----------------
const ALLOWED_STATUSES: Set<string> = new Set([
  '審核中',
  '已核准待領取',
  '使用中',
  '已完成',
  '已退回',
  '已取消',
]);

app.get('/api/admin/auth/status', (req: Request, res: Response) => {
  const cfg = getAdminAuthConfigStatus();
  const authenticated = Boolean(getValidAdminToken(req));
  res.json({
    authenticated,
    configured: cfg.configured,
    source: cfg.source,
  });
});

app.post('/api/admin/auth/setup', requireCsrfHeader, (req: Request, res: Response) => {
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  const result = setupInitialAdminPasscode(passcode);
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, { createdAt: Date.now() });
  setAdminSessionCookie(req, res, token);
  const cfg = getAdminAuthConfigStatus();
  res.status(201).json({ ok: true, authenticated: true, configured: cfg.configured, source: cfg.source });
});

app.post('/api/admin/auth/login', requireCsrfHeader, (req: Request, res: Response) => {
  const cfg = getAdminAuthConfigStatus();
  if (!cfg.configured) {
    res.status(400).json({ error: '管理後台尚未完成初始化設定，請先建立通行碼。' });
    return;
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  if (!passcode.trim()) {
    res.status(400).json({ error: '請輸入管理員通行碼。' });
    return;
  }
  if (!verifyAdminPasscode(passcode)) {
    res.status(401).json({ error: '管理員通行碼不正確，請重新輸入。' });
    return;
  }
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, { createdAt: Date.now() });
  setAdminSessionCookie(req, res, token);
  res.json({ ok: true, authenticated: true, configured: cfg.configured, source: cfg.source });
});

app.post('/api/admin/auth/logout', requireCsrfHeader, (req: Request, res: Response) => {
  const cookies = parseCookies(req);
  const token = cookies[ADMIN_SESSION_COOKIE];
  if (token) adminSessions.delete(token);
  clearAdminSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/admin/overview', requireAdmin, (_req: AuthedRequest, res: Response) => {
  res.json(getAdminOverview());
});

app.post('/api/admin/bookings/:id/review', requireCsrfHeader, requireAdmin, (req: AuthedRequest, res: Response) => {
  const { action, rejectReason } = req.body ?? {};
  if (!['approve', 'reject', 'pickup', 'return'].includes(action)) {
    res.status(400).json({ error: '無效的審核操作。' });
    return;
  }
  const result = adminReviewBooking(req.params.id, action, typeof rejectReason === 'string' ? rejectReason : undefined);
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

app.post('/api/admin/bookings/:id/cancel', requireCsrfHeader, requireAdmin, (req: AuthedRequest, res: Response) => {
  const result = adminCancelBooking(req.params.id);
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

app.get('/api/admin/export.csv', requireAdmin, (req: AuthedRequest, res: Response) => {
  const rawType = typeof req.query.type === 'string' ? req.query.type : 'all';
  const rawStatus = typeof req.query.status === 'string' ? req.query.status : 'all';
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : '';
  const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom : '';
  const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo : '';
  const includeSeeded = req.query.includeSeeded !== 'false';

  const filter: AdminBookingFilter = {
    type: rawType === 'room' || rawType === 'equipment' ? rawType : 'all',
    status: ALLOWED_STATUSES.has(rawStatus) ? (rawStatus as BookingStatus) : 'all',
    q,
    dateFrom,
    dateTo,
    includeSeeded,
  };

  const all = [...listAllBookings()].sort((a, b) =>
    (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)
  );
  const filtered = filterBookingsForAdmin(all, filter);
  const csv = buildCsvFromBookings(filtered);
  const scopeTag = req.query.scope === 'all' ? 'all' : 'filtered';
  const filename = `id-booking-records-${FIXED_NOW_DATE.replace(/-/g, '')}-${scopeTag}.csv`;

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(csv);
});

app.post('/api/admin/reset', requireCsrfHeader, requireAdmin, (_req: AuthedRequest, res: Response) => {
  resetDemoStore();
  res.json({ ok: true });
});

// ---------------- Silent Usability Tracking (student-side beacon, returns nothing sensitive) ----------------
app.post('/api/usability/event', requireCsrfHeader, requireAuth, (req: AuthedRequest, res: Response) => {
  const { taskId, action, durationSeconds, wallStartMs, wallEndMs } = req.body ?? {};
  recordSilentUsabilityEvent(req.user!.studentId, {
    taskId: typeof taskId === 'string' ? taskId : undefined,
    action: typeof action === 'string' ? action : undefined,
    durationSeconds: typeof durationSeconds === 'number' ? durationSeconds : undefined,
    wallStartMs: typeof wallStartMs === 'number' ? wallStartMs : undefined,
    wallEndMs: typeof wallEndMs === 'number' ? wallEndMs : undefined,
  });
  res.json({ ok: true });
});

// ---------------- Admin Usability Testing Console ----------------
app.get('/api/admin/usability/sessions', requireAdmin, (_req: AuthedRequest, res: Response) => {
  res.json(listUsabilitySessions());
});

app.post('/api/admin/usability/sessions', requireCsrfHeader, requireAdmin, (req: AuthedRequest, res: Response) => {
  const { participantId, experimentDate, notes, setActive } = req.body ?? {};
  const result = createUsabilitySession({
    participantId: typeof participantId === 'string' ? participantId : '',
    experimentDate: typeof experimentDate === 'string' ? experimentDate : undefined,
    notes: typeof notes === 'string' ? notes : undefined,
    setActive: setActive !== false,
  });
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.status(201).json(result);
});

app.post('/api/admin/usability/active', requireCsrfHeader, requireAdmin, (req: AuthedRequest, res: Response) => {
  const raw = req.body?.participantId;
  const result = setActiveUsabilityParticipant(typeof raw === 'string' ? raw : null);
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

app.post('/api/admin/usability/sessions/:id/task', requireCsrfHeader, requireAdmin, (req: AuthedRequest, res: Response) => {
  const { taskId, action, durationSeconds, wallStartMs, wallEndMs } = req.body ?? {};
  const result = applyAdminUsabilityTaskAction(req.params.id, {
    taskId: typeof taskId === 'string' ? taskId : undefined,
    action: typeof action === 'string' ? action : undefined,
    durationSeconds: typeof durationSeconds === 'number' ? durationSeconds : undefined,
    wallStartMs: typeof wallStartMs === 'number' ? wallStartMs : undefined,
    wallEndMs: typeof wallEndMs === 'number' ? wallEndMs : undefined,
  });
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

app.delete('/api/admin/usability/sessions/:id', requireCsrfHeader, requireAdmin, (req: AuthedRequest, res: Response) => {
  const result = deleteUsabilitySession(req.params.id);
  if (!result.ok) {
    res.status(404).json(result);
    return;
  }
  res.json(result);
});

app.get('/api/admin/usability/sessions/:id/export.txt', requireAdmin, (req: AuthedRequest, res: Response) => {
  const result = exportUsabilitySessionTxt(req.params.id);
  if (!result.ok || !result.content || !result.filename) {
    res.status(404).json({ error: result.error || '找不到指定的受測者紀錄。' });
    return;
  }
  // ASCII-safe fallback + RFC 5987 UTF-8 filename header for non-ASCII participant IDs
  const asciiFallback = result.filename.replace(/[^\x20-\x7E]/g, '_');
  const encodedName = encodeURIComponent(result.filename);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(result.content);
});

function compactHourRanges(hours: number[]): string {
  if (hours.length === 0) return '無';
  const ranges: string[] = [];
  let start = hours[0];
  let prev = hours[0];
  for (let i = 1; i < hours.length; i++) {
    if (hours[i] === prev + 1) {
      prev = hours[i];
    } else {
      ranges.push(`${start}-${prev + 1}`);
      start = hours[i];
      prev = hours[i];
    }
  }
  ranges.push(`${start}-${prev + 1}`);
  return ranges.join(',');
}

// ---------------- Gemini AI Routes (server-side only via Interactions API) ----------------
app.post('/api/ai/recommend', requireCsrfHeader, requireAuth, async (req: AuthedRequest, res: Response) => {
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 600) : '';
  if (!prompt) {
    res.status(400).json({ error: '請先輸入您的借用需求描述。' });
    return;
  }

  // Build ultra-compact anonymized 7-day availability summary (cuts prompt tokens by ~75% for faster replies)
  const next7 = getNextSevenDays(FIXED_NOW_DATE);
  const weekdayNames = ['日', '一', '二', '三', '四', '五', '六'];
  const compactAvailability = next7
    .map((d) => {
      const wd = weekdayNames[new Date(`${d}T00:00:00Z`).getUTCDay()];
      const roomLine = ROOMS.map((r) => {
        const openHours = getRoomDayCells(r.code, d, req.user!.studentId)
          .filter((c) => c.state === 'available')
          .map((c) => c.hour);
        return `${r.code}:${compactHourRanges(openHours)}`;
      }).join(' ');
      return `${d}(${wd}) ${roomLine}`;
    })
    .join('\n');

  const compactEquipment = getEquipmentAvailability(req.user!, FIXED_NOW_DATE, next7[6])
    .map((e) => {
      const tag = e.status === '不符資格' ? '不符資格' : e.restrictionLabel === '無限制' ? '' : e.restrictionLabel;
      return `${e.id}:${e.name}(${e.availableStock}/${e.totalStock}${tag ? `,${tag}` : ''})`;
    })
    .join(' | ');

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_FAST_MODEL,
      system_instruction: `你是北科大工設系借用顧問，用繁體中文精簡回覆。
現在：${FIXED_NOW_LABEL}。身分：${req.user!.yearText}・${req.user!.track}。
規則：
1. 只能推薦可借連續整點時段（不可捏造教室人數上限、面積或規格）。
2. 拍攝優先 103 攝影棚；討論優先 106 會議室；模型/門禁考慮 201；一般空間 B01/207/301/603/703。
3. 器材限清單內 ID；標示「不符資格」者改寫在 warnings；「資格待確認」於 warnings 提醒。
4. 週六日務必於 warnings 提醒「假日須在前一個上班日 16:00 前完成三方紙本簽核」。
5. 速度優先：summary≤40字、warnings最多2則、rooms最多2筆、equipment最多3筆、reason≤18字。不可出現他人個資。`,
      input: `需求：${prompt}
未來7天可借時段(格式 教室:起-迄)：
${compactAvailability}
器材(ID:名稱(可用/總數,限制))：
${compactEquipment}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            warnings: { type: 'array', items: { type: 'string' } },
            rooms: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  roomCode: { type: 'string' },
                  date: { type: 'string' },
                  startHour: { type: 'integer' },
                  endHour: { type: 'integer' },
                  reason: { type: 'string' },
                },
                required: ['roomCode', 'date', 'startHour', 'endHour', 'reason'],
              },
            },
            equipment: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  equipmentId: { type: 'string' },
                  equipmentName: { type: 'string' },
                  quantity: { type: 'integer' },
                  reason: { type: 'string' },
                },
                required: ['equipmentId', 'equipmentName', 'quantity', 'reason'],
              },
            },
          },
          required: ['summary', 'warnings', 'rooms', 'equipment'],
        },
      },
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const raw = interaction.output_text?.trim() || '{}';
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      res.status(502).json({ error: 'AI 回傳格式異常，請再試一次。' });
      return;
    }

    // Server-side sanity filter so AI never returns invalid room/equipment IDs or past/occupied slots
    const validRooms = (Array.isArray(parsed.rooms) ? parsed.rooms : [])
      .filter((r: { roomCode: string; date: string; startHour: number; endHour: number }) => {
        if (!ROOMS.some((x) => x.code === r.roomCode)) return false;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return false;
        if (r.date === FIXED_NOW_DATE && r.startHour < FIXED_NOW_HOUR) return false;
        if (r.startHour < 8 || r.endHour > 22 || r.endHour <= r.startHour) return false;
        const cells = getRoomDayCells(r.roomCode, r.date, req.user!.studentId);
        for (let h = r.startHour; h < r.endHour; h++) {
          const cell = cells.find((c) => c.hour === h);
          if (!cell || cell.state !== 'available') return false;
        }
        return true;
      })
      .slice(0, 3);

    const validEquip = (Array.isArray(parsed.equipment) ? parsed.equipment : [])
      .map((e: { equipmentId: string; quantity: number; reason: string }) => {
        const real = EQUIPMENT_LIST.find((x) => x.id === e.equipmentId);
        if (!real) return null;
        return {
          equipmentId: real.id,
          equipmentName: real.name,
          quantity: Math.max(1, Math.min(real.totalStock, Number(e.quantity) || 1)),
          reason: String(e.reason || ''),
        };
      })
      .filter(Boolean)
      .slice(0, 5);

    res.json({
      summary: String(parsed.summary || ''),
      warnings: Array.isArray(parsed.warnings) ? parsed.warnings.map(String).slice(0, 4) : [],
      rooms: validRooms,
      equipment: validEquip,
    });
  } catch (err) {
    const { status, message } = extractGeminiErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/check-booking', requireCsrfHeader, requireAuth, async (req: AuthedRequest, res: Response) => {
  const { draftType, roomCode, date, startHour, endHour, headcount, purposeCategory, projectTitle, notes, equipmentId, quantity, borrowDate, returnDate, purposeText } = req.body ?? {};
  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_FAST_MODEL,
      system_instruction: `你是工設系借用系統檢查助手，用繁體中文精簡回覆。
現在：${FIXED_NOW_LABEL}，組別：${req.user!.track}。
規則：${ROOM_RULES.map((r) => `${r.prefix}${r.bold}${r.suffix}`).join('；')}
器材：${EQUIPMENT_LIST.map((e) => `${e.id}:${e.name}(${e.restrictionLabel})`).join('、')}
判斷 verdict（ready 或 attention），summary≤30字，給 1~3 點簡短 tips，最多建議 3 個 suggestedEquipmentIds。勿編造規格。`,
      input: JSON.stringify({
        draftType,
        roomCode,
        date,
        startHour,
        endHour,
        headcount,
        purposeCategory,
        projectTitle,
        notes,
        equipmentId,
        quantity,
        borrowDate,
        returnDate,
        purposeText,
      }),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            verdict: { type: 'string', enum: ['ready', 'attention'] },
            summary: { type: 'string' },
            tips: { type: 'array', items: { type: 'string' } },
            suggestedEquipmentIds: { type: 'array', items: { type: 'string' } },
          },
          required: ['verdict', 'summary', 'tips', 'suggestedEquipmentIds'],
        },
      },
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    } catch {
      res.status(502).json({ error: 'AI 回傳格式異常，請再試一次。' });
      return;
    }
    const validIds = (Array.isArray(parsed.suggestedEquipmentIds) ? parsed.suggestedEquipmentIds : []).filter((id: string) =>
      EQUIPMENT_LIST.some((e) => e.id === id)
    );
    res.json({
      verdict: parsed.verdict === 'ready' ? 'ready' : 'attention',
      summary: String(parsed.summary || ''),
      tips: Array.isArray(parsed.tips) ? parsed.tips.map(String).slice(0, 4) : [],
      suggestedEquipmentIds: validIds.slice(0, 3),
    });
  } catch (err) {
    const { status, message } = extractGeminiErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/draft-rejection', requireCsrfHeader, requireAuthOrAdmin, async (req: AuthedRequest, res: Response) => {
  const { bookingSummary, keyword } = req.body ?? {};
  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_FAST_MODEL,
      system_instruction: '你是系辦審核人員助手。請用繁體中文撰寫一句溫和、明確的退回原因說明（35 字內，直接輸出純文字，不要引號）。',
      input: `申請內容：${String(bookingSummary || '').slice(0, 200)}\n關鍵問題：${String(keyword || '資料不完整或時段衝突').slice(0, 120)}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });
    const text = interaction.output_text?.trim() || '';
    res.json({ reason: text });
  } catch (err) {
    const { status, message } = extractGeminiErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

// ---------------- Frontend Dev / Prod Static ----------------
async function bootstrap() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req: Request, res: Response) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API endpoint not found' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ID Booking Server listening on http://localhost:${PORT}`);
  });
}

bootstrap();
