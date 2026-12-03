'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store';
import { logout as logoutRequest } from '@/features/auth/api/auth.api';
import { removeAuthCookie } from '@/features/auth/actions';

const RESTRICTED_STOREFRONT_ROLES = new Set([
  'Admin',
  'Super Admin',
  'Merchant',
  'Vendor',
  'Merchant user',
]);

export function StorefrontAccessGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const logout = useAuthStore((state) => state.logout);
  const roles = [activeRole, user?.userType, ...(user?.roles ?? [])];
  // Authentication routes must remain available long enough for an ERP user to
  // complete login and be redirected to their dashboard.
  const isAuthRoute = pathname?.startsWith('/auth/');
  const mustSignOut = !isAuthRoute && isAuthenticated && roles.some((role) => role && RESTRICTED_STOREFRONT_ROLES.has(role));

  useEffect(() => {
    if (!mustSignOut) return;
    void (async () => {
      try {
        await logoutRequest();
      } catch {
        // Clear the local and cookie sessions even if the backend session has expired.
      } finally {
        await removeAuthCookie();
        logout();
        router.replace('/auth/login');
      }
    })();
  }, [logout, mustSignOut, router]);

  if (mustSignOut) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-1">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" aria-label="Signing out" />
      </div>
    );
  }

  return <>{children}</>;
}
