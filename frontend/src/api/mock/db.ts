// The explicitly selected offline demo never shares storage with real auth.
// Web: also saved to localStorage, so refreshing the page keeps accounts and rooms.
// Phones: resets when the app fully reloads.
import { Platform } from 'react-native';
import type { DecisionMode, PromptTurn, RoomMessage, RoomOption, RoomPhase } from '../types';
import { verifier } from './credentials';

export interface MockUser {
  id: string;
  playerId: string | null;
  email: string | null;
  displayName: string;
  isGuest: boolean;
  verifier: string | null;
  emailVerified: boolean;
  pendingGuest?: MockSession;
  challenge?: { digest: string; expires: number; attempts: number };
}

export interface MockMember {
  userId: string;
  displayName: string;
  role: 'host' | 'guest';
  isBot: boolean; // pretend players that join and vote on their own
}

export interface MockRoom {
  id: string;
  code: string;
  decisionMode: DecisionMode;
  phase: RoomPhase;
  round: number;
  members: MockMember[];
  conversation: PromptTurn[];
  messages?: RoomMessage[]; // room chat; optional for demo rooms saved before chat existed
  draft: RoomOption[];
  options: RoomOption[];
  votes: { userId: string; optionId: string; accepted: boolean }[];
  feedback: { round: number; optionTitle: string; accepted: boolean; reason: string }[];
  winners: string[];
  retryStatus?: 'pending' | null;
  createdAt: number;
  updatedAt: number;
}

export interface MockDb {
  users: MockUser[];
  rooms: MockRoom[];
}

const STORAGE_KEY = 'unanimous.mockDb';
const SESSION_KEY = 'unanimous.mockSession';

function store() {
  return Platform.OS === 'web' && typeof window !== 'undefined' ? window.localStorage : null;
}

export const db: MockDb = { users: [], rooms: [] };
export interface MockSession { sessionId: string; userId: string }
let session: MockSession | null = null;
let loading: Promise<void> | undefined;
let lastDb: string | null | undefined;

function parse(raw: string | null) {
  try { return raw && JSON.parse(raw); } catch { return null; }
}

async function loadDb(storage: Storage, raw: string | null): Promise<void> {
  const data = parse(raw);
  let migrate = data?.version !== 2 || !!data.sessions;
  const users: MockUser[] = [];
  for (const old of Array.isArray(data?.users) ? data.users : []) {
    if (!old || typeof old.id !== 'string' || typeof old.displayName !== 'string') continue;
    const legacy = !('playerId' in old);
    if (legacy || 'password' in old) migrate = true;
    const id = legacy ? `legacy-user-${old.id}` : old.id;
    const handle = typeof old.username === 'string' ? old.username.trim().toLowerCase() : null;
    const email = old.isGuest ? null : typeof old.email === 'string' ? old.email
      : handle?.includes('@') ? handle : handle && `${handle}@demo.invalid`;
    users.push({
      id, playerId: legacy ? old.id : old.playerId,
      displayName: old.displayName, email, isGuest: !!old.isGuest,
      emailVerified: old.emailVerified ?? !old.isGuest,
      pendingGuest: old.pendingGuest && { sessionId: old.pendingGuest.sessionId, userId: old.pendingGuest.userId },
      challenge: old.challenge && { digest: old.challenge.digest, expires: old.challenge.expires, attempts: old.challenge.attempts },
      verifier: typeof old.verifier === 'string' ? old.verifier
        : !old.isGuest && typeof old.password === 'string' ? await verifier(old.password, id) : null,
    });
  }
  // A different tab may have completed migration while we derived verifiers.
  const latest = storage.getItem(STORAGE_KEY);
  if (latest !== raw) return loadDb(storage, latest);
  db.users = users;
  db.rooms = Array.isArray(data?.rooms) ? data.rooms : [];
  // Rewrite v1 records from an allowlist, discarding plaintext passwords and bearer sessions.
  if (raw && migrate) save();
  else lastDb = raw;
}

async function load() {
  const storage = store();
  if (!storage) return;
  const raw = storage.getItem(STORAGE_KEY);
  if (raw !== lastDb) await loadDb(storage, raw);
  const saved = parse(storage.getItem(SESSION_KEY));
  if (typeof saved?.sessionId === 'string' && db.users.some(u => u.id === saved.userId)) {
    session = { userId: saved.userId, sessionId: saved.sessionId };
  } else {
    session = null;
    storage.removeItem(SESSION_KEY);
  }
}

// Importing the adapter in real mode must not read or write demo storage.
export function ready() {
  return loading ??= load().finally(() => { loading = undefined; });
}

export function save() {
  const storage = store();
  if (!storage) return;
  const raw = JSON.stringify({ version: 2, ...db });
  storage.setItem(STORAGE_KEY, raw);
  lastDb = raw;
}

export function currentSession() { return session; }
export function setSession(next: MockSession | null) {
  if (next) store()?.setItem(SESSION_KEY, JSON.stringify(next));
  else store()?.removeItem(SESSION_KEY);
  session = next;
}

export function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Wait a moment like a real request would, so loading spinners are visible while testing.
export function delay(ms = 400) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}