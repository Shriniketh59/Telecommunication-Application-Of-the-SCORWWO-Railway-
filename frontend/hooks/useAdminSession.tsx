'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { authApi } from '@/services/adminApi';
import type { Admin } from '@/types';

interface SessionValue {
  admin: Admin | null;
  loading: boolean;
  /** Manage landlines, notices; assign complaints. */
  canWrite: boolean;
  /** Work on complaints (STAFF: only their own). */
  canWorkComplaints: boolean;
  canSeeReports: boolean;
  isSuper: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function AdminSessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(true);

  // Accounts with a temporary password must set their own before anything else.
  useEffect(() => {
    if (admin?.mustChangePassword && pathname !== '/admin/profile') router.replace('/admin/profile?mustChange=1');
  }, [admin, pathname, router]);

  const refresh = useCallback(async () => {
    const { admin } = await authApi.me();
    setAdmin(admin);
  }, []);

  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then(({ admin }) => active && setAdmin(admin))
      .catch(() => active && router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // Only on mount: the session does not change while navigating.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setAdmin(null);
      router.replace('/admin/login?loggedOut=1');
    }
  }, [router]);

  return (
    <SessionContext.Provider
      value={{
        admin,
        loading,
        canWrite: admin?.role === 'ADMIN' || admin?.role === 'SUPER_ADMIN',
        canWorkComplaints: admin?.role === 'ADMIN' || admin?.role === 'SUPER_ADMIN' || admin?.role === 'STAFF',
        canSeeReports: admin?.role === 'ADMIN' || admin?.role === 'SUPER_ADMIN' || admin?.role === 'VIEWER',
        isSuper: admin?.role === 'SUPER_ADMIN',
        refresh,
        logout,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useAdminSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useAdminSession must be used inside AdminSessionProvider');
  return ctx;
}
