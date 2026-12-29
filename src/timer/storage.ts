import type { ParticipantSession, ScreenView } from './types';

const SESSIONS_KEY = 'wut_timer_sessions_v1';
const ACTIVE_ID_KEY = 'wut_timer_active_id_v1';
const ACTIVE_VIEW_KEY = 'wut_timer_active_view_v1';

export type SessionsMap = Record<string, ParticipantSession>;

export function loadSessionsMap(): SessionsMap {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as SessionsMap;
  } catch {
    return {};
  }
}

export function saveSessionsMap(map: SessionsMap): void {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function upsertSession(session: ParticipantSession): SessionsMap {
  const map = loadSessionsMap();
  const next: SessionsMap = {
    ...map,
    [session.participantId]: session,
  };
  saveSessionsMap(next);
  return next;
}

export function deleteSessionById(participantId: string): SessionsMap {
  const map = loadSessionsMap();
  const next: SessionsMap = { ...map };
  delete next[participantId];
  saveSessionsMap(next);
  if (loadActiveParticipantId() === participantId) {
    saveActiveParticipantId(null);
    saveActiveView('setup');
  }
  return next;
}

export function loadActiveParticipantId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export function saveActiveParticipantId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE_ID_KEY, id);
    else localStorage.removeItem(ACTIVE_ID_KEY);
  } catch {
    // ignore
  }
}

export function loadActiveView(): ScreenView {
  try {
    const v = localStorage.getItem(ACTIVE_VIEW_KEY);
    if (v === 'timer' || v === 'summary' || v === 'setup') return v;
    return 'setup';
  } catch {
    return 'setup';
  }
}

export function saveActiveView(view: ScreenView): void {
  try {
    localStorage.setItem(ACTIVE_VIEW_KEY, view);
  } catch {
    // ignore
  }
}
