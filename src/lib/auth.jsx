import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { db } from './db';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // undefined = still restoring the session, null = signed out.
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    let alive = true;
    db.authGetSession()
      .then((restored) => {
        if (alive) setSession(restored ?? null);
      })
      .catch(() => {
        if (alive) setSession(null);
      });

    const unsubscribe = db.authOnChange?.((next) => {
      if (alive) setSession(next ?? null);
    });

    return () => {
      alive = false;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (credentials) => {
    const result = await db.authSignIn(credentials);
    setSession(result);
    return result;
  }, []);

  const signUp = useCallback(async (payload) => {
    const result = await db.authSignUp(payload);
    if (result?.session) setSession(result.session);
    return result;
  }, []);

  const signOut = useCallback(async () => {
    await db.authSignOut();
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading: session === undefined,
      signIn,
      signUp,
      signOut,
    }),
    [session, signIn, signUp, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
