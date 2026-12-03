'use server';

import { cookies } from 'next/headers';

const STANDARD_SESSION_MAX_AGE = 60 * 60 * 8;
const REMEMBERED_SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export async function setAuthCookie(
  token: string,
  role: string = 'Customer',
  rememberMe = false,
) {
  const cookieStore = await cookies();
  // An explicit lifetime keeps a normal sign-in available through page reloads.
  // Session cookies are otherwise susceptible to being discarded by some
  // browser/dev-server combinations despite the tab still being open.
  const maxAge = rememberMe
    ? REMEMBERED_SESSION_MAX_AGE
    : STANDARD_SESSION_MAX_AGE;

  cookieStore.set({
    name: 'aba_auth_token',
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  });
  
  // Storing role in a non-httpOnly cookie allows middleware to route correctly
  // based on role without decoding JWTs (in mock mode).
  cookieStore.set({
    name: 'aba_auth_role',
    value: role,
    httpOnly: false, // UI can read this if necessary
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  });
}

export async function removeAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.delete('aba_auth_token');
  cookieStore.delete('aba_auth_role');
}
