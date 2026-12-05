import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const CUSTOMER_ROLE = 'Customer';
const STOREFRONT_RESTRICTED_ROLES = new Set([
  'Admin',
  'Super Admin',
  'Merchant',
  'Vendor',
  'Merchant user',
]);

/**
 * Optimistically guards private application shells. The backend remains the
 * authority for validating tokens and permissions on every API request.
 */
export function proxy(request: NextRequest) {
  const token = request.cookies.get('aba_auth_token')?.value;
  const role = request.cookies.get('aba_auth_role')?.value;
  const pathname = request.nextUrl.pathname;
  const isPrivateRoute = pathname.startsWith('/erp') || pathname.startsWith('/portal') || pathname.startsWith('/pos');
  const isGuestOnlyRoute = pathname === '/auth/login' || pathname === '/auth/register';
  const isStorefrontRoute = !pathname.startsWith('/auth/') && !pathname.startsWith('/erp') && !pathname.startsWith('/pos') && !pathname.startsWith('/api') && !pathname.startsWith('/_next');
  // Merchant applicants must remain signed in to edit a pending/rejected
  // onboarding application. The backend scopes this endpoint to their own
  // application, so this exception does not grant storefront access.
  const isMerchantOnboardingRoute = pathname.startsWith('/merchants/onboarding');
  const canAccessOwnOnboarding =
    isMerchantOnboardingRoute && (role === 'Merchant' || role === 'Vendor');

  // Login and registration are guest-only pages. An already authenticated
  // visitor should never land back on them after a dashboard navigation or
  // refresh.
  if (token && role && isGuestOnlyRoute) {
    const destination = role === CUSTOMER_ROLE ? '/portal/dashboard' : '/erp/dashboard';
    return NextResponse.redirect(new URL(destination, request.url));
  }

  if (
    token &&
    role &&
    isStorefrontRoute &&
    STOREFRONT_RESTRICTED_ROLES.has(role) &&
    !canAccessOwnOnboarding
  ) {
    const loginUrl = new URL('/auth/login', request.url);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete('aba_auth_token');
    response.cookies.delete('aba_auth_role');
    return response;
  }

  // A short-lived access token can be renewed client-side using the HttpOnly
  // refresh cookie. Keep a previously authenticated shell reachable when its
  // non-sensitive role marker is still present; APIs remain protected by the
  // backend and the client immediately refreshes before retrying them.
  if (!token && !role && isPrivateRoute) {
    const loginUrl = new URL('/auth/login', request.url);
    loginUrl.searchParams.set('next', `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (
    role === CUSTOMER_ROLE &&
    (request.nextUrl.pathname.startsWith('/erp') ||
      request.nextUrl.pathname.startsWith('/pos'))
  ) {
    const dashboardUrl = new URL('/portal/dashboard', request.url);
    dashboardUrl.searchParams.set('denied', '1');
    dashboardUrl.searchParams.set('from', request.nextUrl.pathname);
    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
