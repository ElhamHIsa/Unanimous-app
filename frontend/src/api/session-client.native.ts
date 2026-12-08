import { expoClient } from '@better-auth/expo/client';
import { anonymousClient, emailOTPClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';
import { API_URL } from '@/config';

export const sessionClient = createAuthClient({
  baseURL: API_URL,
  plugins: [anonymousClient(), emailOTPClient(), expoClient({
    scheme: 'unanimous', storagePrefix: 'unanimous.auth', storage: SecureStore, disableCache: true,
  })],
});

async function cookieHeaders(): Promise<Record<string, string>> {
  const cookie = await sessionClient.getCookie();
  return cookie ? { Cookie: cookie } : {};
}

export async function sessionRequest(): Promise<RequestInit> {
  return { credentials: 'omit', headers: await cookieHeaders() };
}

export async function openSessionSocket(url: string): Promise<WebSocket> {
  // RN accepts upgrade headers as its third argument (unlike the browser constructor).
  const Socket = WebSocket as new (
    url: string, protocols: string[], options: { headers: Record<string, string> },
  ) => WebSocket;
  return new Socket(url, [], { headers: await cookieHeaders() });
}
