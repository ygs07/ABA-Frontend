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
  const refreshToken = request.cookies.get('refresh_token')?.value;
  const pathname = request.nextUrl.pathname;
  const isPrivateRoute = pathname.startsWith('/erp') || pathname.startsWith('/portal') || pathname.startsWith('/pos');
  const isGuestOnlyRoute =
    pathname === '/auth/login' ||
    pathname === '/auth/register' ||
    pathname.startsWith('/merchants/onboarding');
  const isStorefrontRoute = !pathname.startsWith('/auth/') && !pathname.startsWith('/erp') && !pathname.startsWith('/pos') && !pathname.startsWith('/api') && !pathname.startsWith('/_next');
  // Login, registration, and merchant onboarding submission are guest-only
  // pages. Signed-in merchants edit their submission from the ERP dashboard.
  // The token is the session credential; the role marker is only used to pick
  // the customer landing page. Requiring both allowed a signed-in user whose
  // non-sensitive role cookie was unavailable to visit login or registration.
  if (token && isGuestOnlyRoute) {
    const destination = role === CUSTOMER_ROLE ? '/portal/dashboard' : '/erp/dashboard';
    return NextResponse.redirect(new URL(destination, request.url));
  }

  if (
    token &&
    role &&
    isStorefrontRoute &&
    STOREFRONT_RESTRICTED_ROLES.has(role)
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
  // An access token can expire between RSC navigations while the HttpOnly
  // refresh token is still valid. Let the protected shell load in that state
  // so the client API layer can renew the session; redirecting here first
  // creates a /erp → /auth/login loop before refresh has a chance to run.
  if (!token && !role && !refreshToken && isPrivateRoute) {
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
