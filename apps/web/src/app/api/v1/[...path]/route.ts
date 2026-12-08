import { proxyApiRequest } from '@/lib/server/apiProxy';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ path: string[] }> };

const STANDARD_SESSION_MAX_AGE = 60 * 60 * 8;
const REMEMBERED_SESSION_MAX_AGE = 60 * 60 * 24 * 7;

function isSessionRoute(path: string[]) {
  return path.length === 2 && path[0] === 'auth' && path[1] === 'session';
}

function isSecureRequest(request: Request) {
  const url = new URL(request.url);

  // Next's local development server may include x-forwarded-proto even when
  // the browser is actually on http://localhost. A Secure cookie is then
  // accepted in the session response but never sent on the first protected
  // request, producing a 401 → refresh loop. Local hosts must always use a
  // non-Secure cookie; deployed HTTPS traffic still uses Secure cookies.
  if (
    url.hostname === 'localhost' ||
    url.hostname === '127.0.0.1' ||
    url.hostname === '[::1]'
  ) {
    return false;
  }

  return url.protocol === 'https:' ||
    request.headers.get('x-forwarded-proto') === 'https';
}

async function proxy(request: Request, context: RouteContext) {
  const { path } = await context.params;
  return proxyApiRequest(request, path);
}

async function createSession(request: Request, context: RouteContext) {
  const { path } = await context.params;
  if (!isSessionRoute(path)) return proxyApiRequest(request, path);

  const body = (await request.json().catch(() => null)) as {
    token?: unknown;
    role?: unknown;
    rememberMe?: unknown;
  } | null;
  if (!body || typeof body.token !== 'string' || !body.token || typeof body.role !== 'string' || !body.role) {
    return NextResponse.json({ message: 'A token and role are required.' }, { status: 400 });
  }

  const response = NextResponse.json({ success: true });
  const maxAge = body.rememberMe ? REMEMBERED_SESSION_MAX_AGE : STANDARD_SESSION_MAX_AGE;
  const secure = isSecureRequest(request);
  response.cookies.set('aba_auth_token', body.token, {
    httpOnly: true,
    // Local production-mode builds still run on http://localhost. Cookie
    // security must follow the request transport, not NODE_ENV.
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge,
  });
  response.cookies.set('aba_auth_role', body.role, {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge,
  });
  return response;
}

async function clearSession(request: Request, context: RouteContext) {
  const { path } = await context.params;
  if (!isSessionRoute(path)) return proxyApiRequest(request, path);

  const response = NextResponse.json({ success: true });
  const secure = isSecureRequest(request);
  for (const [name, httpOnly] of [
    ['aba_auth_token', true],
    ['aba_auth_role', false],
  ] as const) {
    response.cookies.set(name, '', {
      httpOnly,
      secure,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
  }
  return response;
}

export async function GET(request: Request, context: RouteContext) {
  return proxy(request, context);
}

export async function POST(request: Request, context: RouteContext) {
  return createSession(request, context);
}

export async function PUT(request: Request, context: RouteContext) {
  return proxy(request, context);
}

export async function PATCH(request: Request, context: RouteContext) {
  return proxy(request, context);
}

export async function DELETE(request: Request, context: RouteContext) {
  return clearSession(request, context);
}

export async function HEAD(request: Request, context: RouteContext) {
  return proxy(request, context);
}
