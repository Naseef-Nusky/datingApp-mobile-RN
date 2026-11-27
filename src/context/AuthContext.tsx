import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from '../api/client';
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

  useEffect(() => {
    (async () => {
      try {
        await refreshMe();
      } catch {
        await setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshMe]);

  const login = useCallback(async (email: string, password: string) => {
    try {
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
        // Refresh so registrationComplete / credits match server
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
