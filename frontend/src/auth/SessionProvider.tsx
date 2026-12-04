// Session context: who is signed in, their token, and log in / sign up / guest / sign out.
// The session is saved on the device, so reopening the app keeps you signed in.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '@/api/auth';
import { ApiError, errorMessage } from '@/api/client';
import type { AuthResponse, LogInInput, SignUpInput, User } from '@/api/types';
import { clearSession, loadSession, saveSession } from '@/auth/storage';

interface SessionContextValue {
  isLoading: boolean; // true while reading the saved session at startup
  isSignedIn: boolean;
  user: User | null;
  token: string | null;
  logIn: (input: LogInInput) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  continueAsGuest: () => Promise<void>;
  signOut: () => Promise<void>;
  // Turns any API error into a sentence for the screen. A 401 (session expired) also signs you out.
  handleApiError: (error: unknown) => string;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // On startup, restore the saved session (if any).
  useEffect(() => {
    let active = true;
    loadSession().then((saved) => {
      if (!active) return;
      setSession(saved);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<SessionContextValue>(() => {
    // Save first, then update state: the guards in app/_layout.tsx react to the new state.
    const start = async (next: AuthResponse) => {
      await saveSession(next);
      setSession(next);
    };

    const signOut = async () => {
      await clearSession();
      setSession(null);
    };

    return {
      isLoading,
      isSignedIn: session !== null,
      user: session?.user ?? null,
      token: session?.token ?? null,
      logIn: async (input) => start(await authApi.logIn(input)),
      signUp: async (input) => start(await authApi.signUp(input)),
      continueAsGuest: async () => start(await authApi.continueAsGuest()),
      signOut,
      handleApiError: (error) => {
        if (error instanceof ApiError && error.status === 401) {
          signOut().catch(() => {});
        }
        return errorMessage(error);
      },
    };
  }, [isLoading, session]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}