// TEMPORARY (step 1): an in-memory "signed in" flag so the flow can be clicked through.
// Step 2 replaces this with real sessions (token, storage, mock API). useSession() stays compatible.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

interface SessionContextValue {
  isSignedIn: boolean;
  signIn: () => void;
  signOut: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [isSignedIn, setIsSignedIn] = useState(false);

  const value = useMemo(
    () => ({
      isSignedIn,
      signIn: () => setIsSignedIn(true),
      signOut: () => setIsSignedIn(false),
    }),
    [isSignedIn],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}