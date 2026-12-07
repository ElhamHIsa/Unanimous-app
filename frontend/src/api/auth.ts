import { USE_MOCK_API } from '@/config';
import { apiFetch, ApiError } from './client';
import { mockAuth } from './mock/auth';
import { sessionClient } from './session-client';
import type { AuthApi } from './types';

function check(error: { status: number; message?: string } | null) {
  if (error) throw new ApiError(error.status, error.message || 'Authentication request failed.');
}

const realAuth: AuthApi = {
  async restore() {
    const { data, error } = await sessionClient.getSession({ query: { disableCookieCache: true } });
    if (error?.status === 401) return null;
    check(error);
    if (!data) return null;
    try {
      const { playerId } = await apiFetch<{ playerId: string }>('/me');
      if (!playerId) throw new ApiError(502, 'The server did not return a player identity.');
      const isGuest = data.user.isAnonymous === true;
      return {
        sessionId: data.session.id,
        playerId,
        user: { id: data.user.id, email: isGuest ? null : data.user.email, displayName: isGuest ? 'Guest' : data.user.name, isGuest },
      };
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  async signUp({ displayName, email, password }) {
    check((await sessionClient.signUp.email({ name: displayName, email, password })).error);
  },
  async logIn(input) {
    check((await sessionClient.signIn.email(input)).error);
  },
  async continueAsGuest() {
    check((await sessionClient.signIn.anonymous()).error);
  },
  async signOut() {
    check((await sessionClient.signOut()).error);
  },
};

export const authApi = USE_MOCK_API ? mockAuth : realAuth;
