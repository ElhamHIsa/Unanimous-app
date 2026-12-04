// The mock "server": a tiny in-memory database so the app works before the backend is ready.
// Web: also saved to localStorage, so refreshing the page keeps accounts.
// Phones: resets when the app fully reloads.
import { Platform } from 'react-native';

export interface MockUser {
  id: string;
  username: string | null; // null for guests
  displayName: string;
  isGuest: boolean;
  password: string | null; // MOCK ONLY. A real server stores a salted hash, never the password.
}

export interface MockDb {
  users: MockUser[];
  sessions: Record<string, string>; // token -> user id
}

const STORAGE_KEY = 'unanimous.mockDb';
const canPersist = Platform.OS === 'web' && typeof window !== 'undefined' && !!window.localStorage;

function load(): MockDb {
  const empty: MockDb = { users: [], sessions: {} };
  if (!canPersist) return empty;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? { ...empty, ...(JSON.parse(raw) as Partial<MockDb>) } : empty;
  } catch {
    return empty;
  }
}

export const db: MockDb = load();

// Call after every change.
export function save() {
  if (canPersist) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function newToken() {
  return `${newId()}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

// Wait a moment like a real request would, so loading spinners are visible while testing.
export function delay(ms = 400) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}