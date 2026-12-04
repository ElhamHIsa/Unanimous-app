// Saves the session on PHONES, encrypted with SecureStore. (Web uses storage.ts.)
import * as SecureStore from 'expo-secure-store';
import type { AuthResponse } from '@/api/types';

const KEY = 'unanimous.session';

export async function loadSession(): Promise<AuthResponse | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? (JSON.parse(raw) as AuthResponse) : null;
  } catch {
    return null;
  }
}

export async function saveSession(session: AuthResponse): Promise<void> {
  await SecureStore.setItemAsync(KEY, JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY);
}