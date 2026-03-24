'use client';

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { AuthUser, clearTokens, fetchMe, getTokens } from '@/lib/auth';
import { api } from '@/lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  permissions: Record<string, boolean>;
  loading: boolean;
  setUser: (u: AuthUser | null) => void;
  logout: () => void;
  refresh: () => Promise<void>;
  /** Vérifie si l'utilisateur a une permission. SUPER_ADMIN → toujours true. */
  can: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const { accessToken } = getTokens();
    if (!accessToken) { setLoading(false); return; }
    try {
      const me = await fetchMe();
      setUser(me);
      // Charger les permissions effectives (rôle + surcharges DB)
      try {
        const res = await api.get('/permissions/mine');
        setPermissions(res.data?.data ?? res.data ?? {});
      } catch {
        setPermissions({});
      }
    } catch {
      clearTokens();
      setUser(null);
      setPermissions({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const logout = () => {
    clearTokens();
    setUser(null);
    setPermissions({});
    window.location.href = '/login';
  };

  const can = useCallback(
    (permission: string): boolean => {
      if (!user) return false;
      // Toujours vérifier les permissions chargées depuis l'API,
      // même pour le SUPER_ADMIN (dont les défauts sont limités intentionnellement).
      // Le bypass SUPER_ADMIN existe uniquement côté backend (guard).
      return permissions[permission] ?? false;
    },
    [user, permissions],
  );

  return (
    <AuthContext.Provider value={{ user, permissions, loading, setUser, logout, refresh, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
