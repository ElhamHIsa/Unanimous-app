import { createAuthClient } from 'better-auth/react';
import { anonymousClient } from 'better-auth/client/plugins';
import { API_URL } from '@/config';

export const sessionClient = createAuthClient({
  baseURL: API_URL,
  plugins: [anonymousClient()],
});

export async function sessionRequest(): Promise<RequestInit> {
  return { credentials: 'same-origin' };
}

export async function openSessionSocket(url: string): Promise<WebSocket> {
  return new WebSocket(url);
}
