import type { AuthApi, AuthResponse } from '@/api/types';

type Snapshot =
  | { status: 'loading' | 'signedOut'; session: null }
  | { status: 'ready'; session: AuthResponse }
  | { status: 'error'; session: null; error: unknown };

export function createSessionLifecycle(api: AuthApi, announce: () => void) {
  let state: Snapshot = { status: 'loading', session: null };
  let generation = 0;
  let writing = false;
  let refreshRequested = false;
  const listeners = new Set<() => void>();
  const publish = (next: Snapshot) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  async function restore(version: number) {
    try {
      const session = await api.restore();
      if (generation === version && !refreshRequested) {
        publish(session ? { status: 'ready', session } : { status: 'signedOut', session: null });
      }
    } catch (error) {
      if (generation !== version || refreshRequested) return;
      if (error && typeof error === 'object' && 'status' in error && error.status === 401) {
        publish({ status: 'signedOut', session: null });
      } else {
        publish({ status: 'error', session: null, error });
      }
    }
  }

  async function revalidate() {
    if (writing) {
      refreshRequested = true;
      return;
    }
    await restore(++generation);
  }

  async function mutate(action: () => Promise<void>, logout = false) {
    if (writing) throw new Error('Another account change is in progress.');
    writing = true;
    const version = ++generation;
    try {
      await action();
      announce();
      if (generation !== version) return;
      if (logout) publish({ status: 'signedOut', session: null });
      else {
        refreshRequested = false;
        await restore(version);
      }
    } finally {
      if (generation === version) {
        writing = false;
        if (refreshRequested) {
          refreshRequested = false;
          await revalidate();
        }
      }
    }
    if (!logout && generation === version && state.status === 'signedOut') {
      throw new Error('No active session after authentication.');
    }
  }

  return {
    snapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    invalidate() {
      ++generation;
      writing = false;
      refreshRequested = false;
    },
    revalidate,
    logIn: (input: Parameters<AuthApi['logIn']>[0]) => mutate(() => api.logIn(input)),
    signUp: (input: Parameters<AuthApi['signUp']>[0]) => mutate(() => api.signUp(input)),
    continueAsGuest: () => mutate(() => api.continueAsGuest()),
    signOut: () => mutate(() => api.signOut(), true),
  };
}
