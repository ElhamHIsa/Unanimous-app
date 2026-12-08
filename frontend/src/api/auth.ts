import { USE_MOCK_API } from '@/config';
import { apiFetch, ApiError } from './client';
import { mockAuth } from './mock/auth';
import { sessionClient } from './session-client';
import type { AuthApi } from './types';

function check(error: { status: number; message?: string; code?: string } | null) {
  if (!error) return;
  const messages: Record<string, string> = {
    INVALID_OTP: 'That code is not valid. Enter the newest code or request another.',
    OTP_EXPIRED: 'That code expired. Request a new code.',
    TOO_MANY_ATTEMPTS: 'Too many incorrect attempts. Request a new code.',
  };
  throw new ApiError(error.status, error.status === 429 ? 'Too many requests. Wait a little before trying again.'
    : messages[error.code ?? ''] || error.message || 'Authentication request failed.', error.code);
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
    return { status: 'verificationPending', email };
  },
  async logIn(input, switchAccount = false) {
    const { error } = await sessionClient.signIn.email(input, switchAccount
      ? { headers: { 'x-unanimous-switch-account': '1' } } : undefined);
    if (error?.code === 'EMAIL_NOT_VERIFIED') return { status: 'verificationPending', email: input.email };
    if (error?.code === 'GUEST_SEAT_CONFLICT') return { status: 'guestSeatConflict' };
    check(error);
    return { status: 'signedIn' };
  },
  async verifyEmail(email, otp) {
    check((await sessionClient.emailOtp.verifyEmail({ email, otp })).error);
  },
  async resendVerification(email) {
    check((await sessionClient.emailOtp.sendVerificationOtp({ email, type: 'email-verification' })).error);
  },
  async continueAsGuest() {
    check((await sessionClient.signIn.anonymous()).error);
  },
  async signOut() {
    check((await sessionClient.signOut()).error);
  },
};

export const authApi = USE_MOCK_API ? mockAuth : realAuth;
