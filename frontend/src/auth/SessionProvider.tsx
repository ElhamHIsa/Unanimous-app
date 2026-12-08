import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { authApi } from '@/api/auth';
import { ApiError, errorMessage } from '@/api/client';
import { createSessionLifecycle } from '@/auth/lifecycle';
import { removeLegacySession } from '@/auth/storage';
import { USE_MOCK_API } from '@/config';

function createSessionSource() {
  let channel: BroadcastChannel | null = null;
  const lifecycle = createSessionLifecycle(authApi, () => channel?.postMessage('changed'));
  function observeOtherTabs(refresh: () => void) {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    window.addEventListener('focus', refresh);
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(`unanimous.${USE_MOCK_API ? 'demo' : 'auth'}.changes`);
      channel.onmessage = refresh;
    }
    return () => {
      window.removeEventListener('focus', refresh);
      channel?.close();
      channel = null;
    };
  }
  return { lifecycle, observeOtherTabs };
}

function useSessionState() {
  const [{ lifecycle, observeOtherTabs }] = useState(createSessionSource);
  const snapshot = useSyncExternalStore(lifecycle.subscribe, lifecycle.snapshot, lifecycle.snapshot);
  const { session } = snapshot;

  useEffect(() => {
    void removeLegacySession().catch(() => { /* Storage may be disabled; never block cookie auth. */ });
    const refresh = () => { void lifecycle.revalidate(); };
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    const cleanup = observeOtherTabs(refresh);
    return () => {
      lifecycle.invalidate();
      subscription.remove();
      cleanup?.();
    };
  }, [lifecycle, observeOtherTabs]);

  const sessionId = session?.sessionId ?? null;
  return useMemo(() => ({
    status: snapshot.status,
    isLoading: snapshot.status === 'loading',
    isSignedIn: snapshot.status === 'ready',
    sessionError: snapshot.status === 'error' ? errorMessage(snapshot.error) : null,
    user: session?.user ?? null,
    sessionId,
    playerId: session?.playerId ?? null,
    logIn: lifecycle.logIn,
    signUp: lifecycle.signUp,
    verifyEmail: lifecycle.verifyEmail,
    resendVerification: lifecycle.resendVerification,
    continueAsGuest: lifecycle.continueAsGuest,
    signOut: lifecycle.signOut,
    revalidate: lifecycle.revalidate,
    handleApiError(error: unknown) {
      if (error instanceof ApiError && error.status === 401 && sessionId && lifecycle.snapshot().session?.sessionId === sessionId) {
        void lifecycle.revalidate();
      }
      return errorMessage(error);
    },
  }), [snapshot, session, sessionId, lifecycle]);
}

const SessionContext = createContext<ReturnType<typeof useSessionState> | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const value = useSessionState();
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}
