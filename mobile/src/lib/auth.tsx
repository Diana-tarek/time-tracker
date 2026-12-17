import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, request } from './api';
import { storage } from './storage';

interface Session { token: string; expiresAt: number }
interface Auth {
  session: Session | null;
  ready: boolean;
  notice: string;
  signIn: (path: '/auth/login' | '/auth/register', body: object) => Promise<void>;
  signOut: (notice?: string) => Promise<void>;
  call: <T>(path: string, method?: string, body?: unknown) => Promise<T>;
}

const KEY = 'session';
const EXPIRED = 'Your session expired. Please sign in again.';
const AuthContext = createContext<Auth>(null!);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState('');

  const signOut = useCallback(async (message = '') => {
    await storage.remove(KEY);
    setNotice(message);
    setSession(null);
  }, []);

  useEffect(() => {
    storage.get(KEY)
      .then((raw) => {
        const saved = raw ? (JSON.parse(raw) as Session) : null;
        if (saved && saved.expiresAt * 1000 > Date.now()) setSession(saved);
      })
      .finally(() => setReady(true));
  }, []);

  // auto-logout the moment the JWT expires
  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(() => void signOut(EXPIRED), session.expiresAt * 1000 - Date.now());
    return () => clearTimeout(timer);
  }, [session, signOut]);

  const signIn = useCallback<Auth['signIn']>(async (path, body) => {
    const next = await request<Session>(path, undefined, 'POST', body);
    await storage.set(KEY, JSON.stringify(next));
    setNotice('');
    setSession(next);
  }, []);

  const call = useCallback(
    async <T,>(path: string, method?: string, body?: unknown) => {
      try {
        return await request<T>(path, session?.token, method, body);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) await signOut(EXPIRED);
        throw e;
      }
    },
    [session, signOut],
  );

  const value = useMemo(() => ({ session, ready, notice, signIn, signOut, call }), [session, ready, notice, signIn, signOut, call]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
