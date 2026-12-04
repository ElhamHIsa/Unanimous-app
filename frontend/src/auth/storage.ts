// Saves the session on WEB (localStorage). Phones use storage.native.ts (SecureStore) instead:
// Expo picks the .native.ts file automatically on Android/iOS.
import type { AuthResponse } from '@/api/types';

const KEY = 'unanimous.session';
const store = () => (typeof window !== 'undefined' ? window.localStorage : null);

export async function loadSession(): Promise<AuthResponse | null> {
  try {
    const raw = store()?.getItem(KEY);
    return raw ? (JSON.parse(raw) as AuthResponse) : null;
  } catch {
    return null;
  }
}

export async function saveSession(session: AuthResponse): Promise<void> {
  store()?.setItem(KEY, JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
  store()?.removeItem(KEY);
}