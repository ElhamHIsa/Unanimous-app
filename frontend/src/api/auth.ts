// Auth endpoints. Screens use `authApi`; it's the mock until EXPO_PUBLIC_USE_MOCK_API=false.
import { USE_MOCK_API } from '@/config';
import { apiFetch } from './client';
import { mockAuth } from './mock/auth';
import type { AuthApi, AuthResponse } from './types';

// Real backend.
//   POST /guests         exists today            -> { id, token }
//   POST /auth/register  NOT BUILT YET (backend) -> body SignUpInput, returns AuthResponse (409 if username taken)
//   POST /auth/login     NOT BUILT YET (backend) -> body LogInInput,  returns AuthResponse (401 if wrong)
const httpAuth: AuthApi = {
  signUp: (input) => apiFetch<AuthResponse>('/auth/register', { method: 'POST', body: input }),
  logIn: (input) => apiFetch<AuthResponse>('/auth/login', { method: 'POST', body: input }),
  async continueAsGuest() {
    const { id, token } = await apiFetch<{ id: string; token: string }>('/guests', { method: 'POST' });
    return { token, user: { id, username: null, displayName: 'Guest', isGuest: true } };
  },
};

export const authApi: AuthApi = USE_MOCK_API ? mockAuth : httpAuth;