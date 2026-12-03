import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { api, getToken, setToken } from '../api/client';
import { syncMobileDbTarget } from '../api/dbTarget';
import { disconnectAppSocket } from '../api/socket';
import type { User } from '../types';
import { normalizeAuthUser } from '../utils/authUser';

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; message?: string }>;
  loginWithToken: (token: string, user?: User | null) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    const token = await getToken();
    if (!token) {
      setUser(null);
      return;
    }
    const { data } = await api.get('/api/auth/me');
    setUser(normalizeAuthUser(data));
  }, []);

  const applyDbTarget = useCallback(async () => {
    const { changed } = await syncMobileDbTarget();
    if (changed) {
      await setToken(null);
      disconnectAppSocket();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await applyDbTarget();
        await refreshMe();
      } catch {
        await setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [applyDbTarget, refreshMe]);

  // Re-check CRM DB mode when app returns to foreground
  useEffect(() => {
    const onState = async (state: AppStateStatus) => {
      if (state !== 'active') return;
      try {
        const { changed } = await syncMobileDbTarget();
        if (changed) {
          await setToken(null);
          disconnectAppSocket();
          setUser(null);
        }
      } catch {
        /* ignore */
      }
    };
    const sub = AppState.addEventListener('change', onState);
    return () => sub.remove();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      await syncMobileDbTarget();
      const { data } = await api.post('/api/auth/login', { email, password });
      if (!data?.token) return { ok: false, message: 'No token returned' };
      await setToken(data.token);
      setUser(normalizeAuthUser(data));
      return { ok: true };
    } catch (e: any) {
      return {
        ok: false,
        message: e?.response?.data?.message || e?.message || 'Login failed',
      };
    }
  }, []);

  const loginWithToken = useCallback(
    async (token: string, nextUser?: User | null) => {
      await setToken(token);
      if (nextUser) {
        setUser(normalizeAuthUser({ user: nextUser }, nextUser));
        try {
          await refreshMe();
        } catch {
          /* keep merged user */
        }
      } else {
        await refreshMe();
      }
    },
    [refreshMe]
  );

  const logout = useCallback(async () => {
    await setToken(null);
    disconnectAppSocket();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, loginWithToken, logout, refreshMe }),
    [user, loading, login, loginWithToken, logout, refreshMe]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
