export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const API_MODE = process.env.NEXT_PUBLIC_API_MODE || "api";

let isRedirectingForUnauthorizedResponse = false;
type RefreshSessionResult = 'refreshed' | 'invalid' | 'throttled';

let refreshSessionPromise: Promise<RefreshSessionResult> | null = null;

function cookieValue(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  return document.cookie
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

type RefreshUserProfile = {
  user_type?: { name?: string } | null;
  roles?: Array<{ name?: string }>;
};

async function resolveRefreshedSessionRole(accessToken: string): Promise<string | undefined> {
  const storedRole = cookieValue('aba_auth_role');
  if (storedRole) return decodeURIComponent(storedRole);

  // The role marker is deliberately non-authoritative. It may be unavailable
  // to JavaScript in privacy-restricted browser contexts even though it is
  // still sent to middleware. Resolve the role from the authenticated profile
  // using the freshly renewed token instead of turning a valid refresh into a
  // logout.
  const response = await fetch('/api/v1/auth/me', {
    credentials: 'include',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) return undefined;

  const payload = (await response.json().catch(() => null)) as
    | RefreshUserProfile
    | ApiEnvelope<RefreshUserProfile>
    | null;
  const user = payload && isApiEnvelope<RefreshUserProfile>(payload)
    ? payload.data
    : payload;

  const restrictedRole = user?.roles?.find(
    (role) => role.name === 'Analytics' || role.name === 'Read Only Administrator',
  )?.name;
  return restrictedRole ?? user?.user_type?.name ?? user?.roles?.find((role) => role.name)?.name;
}

async function refreshAuthenticatedSession(): Promise<RefreshSessionResult> {
  if (typeof window === 'undefined') return 'invalid';
  if (refreshSessionPromise) return refreshSessionPromise;

  refreshSessionPromise = (async () => {
    try {
      const refreshResponse = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        // The token is intentionally supplied by the HttpOnly cookie, not
        // exposed to browser JavaScript. An explicit body keeps DTO parsing
        // consistent across Next/Vercel runtimes.
        body: '{}',
      });
      if (refreshResponse.status === 429) return 'throttled';
      if (!refreshResponse.ok) return 'invalid';

      const refreshPayload = (await refreshResponse.json()) as { access_token?: string; data?: { access_token?: string } };
      const token = refreshPayload.access_token ?? refreshPayload.data?.access_token;
      if (!token) return 'invalid';
      const role = await resolveRefreshedSessionRole(token);
      if (!role) return 'invalid';

      const sessionResponse = await fetch('/api/v1/auth/session', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, role, rememberMe: true }),
      });
      return sessionResponse.ok ? 'refreshed' : 'invalid';
    } catch {
      return 'invalid';
    } finally {
      refreshSessionPromise = null;
    }
  })();

  return refreshSessionPromise;
}

async function redirectToLoginAfterUnauthorizedResponse() {
  if (typeof window === 'undefined' || isRedirectingForUnauthorizedResponse) return;
  isRedirectingForUnauthorizedResponse = true;
  window.localStorage.removeItem('aba_ui_auth_state');
  document.cookie = 'aba_auth_role=; Max-Age=0; path=/';
  try {
    await fetch('/api/v1/auth/session', {
      method: 'DELETE',
      credentials: 'include',
    });
  } finally {
    const currentPath = `${window.location.pathname}${window.location.search}`;
    const loginPath = `/auth/login?next=${encodeURIComponent(currentPath)}`;
    window.location.replace(loginPath);
  }
}

type ApiEnvelope<T> = {
  success?: boolean;
  statusCode?: number;
  message?: string;
  data?: T;
};

function isApiEnvelope<T>(value: unknown): value is ApiEnvelope<T> {
  return Boolean(
    value &&
      typeof value === "object" &&
      ("success" in value || "statusCode" in value) &&
      "data" in value,
  );
}

function resolveRequestUrl(endpoint: string): string {
  if (typeof window !== 'undefined' || !endpoint.startsWith('/')) {
    return endpoint;
  }

  const baseApiUrl = process.env.BASE_API_URL;
  if (baseApiUrl && endpoint.startsWith('/api/v1')) {
    try {
      const parsed = new URL(baseApiUrl);
      const basePath = parsed.pathname.replace(/\/+$/, '');
      const apiPrefix = basePath.endsWith('/api/v1')
        ? basePath
        : basePath.endsWith('/api')
          ? `${basePath}/v1`
          : `${basePath}/api/v1`;
      const suffix = endpoint.slice('/api/v1'.length);
      return `${parsed.origin}${apiPrefix}${suffix}`;
    } catch {
      // Fall through to local origin fallback if BASE_API_URL is malformed
    }
  }

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : `http://localhost:${process.env.PORT || 3000}`);

  return `${origin.replace(/\/+$/, '')}${endpoint}`;
}

export async function fetchApi<T>(
  endpoint: string,
  options?: RequestInit,
  retryAfterRefresh = true,
): Promise<T> {
  // Mock logic placeholder
  if (API_MODE === "mock") {
    return {} as T;
  }
  const res = await fetch(resolveRequestUrl(endpoint), {
    ...options,
    credentials: options?.credentials ?? "include",
  });
  if (!res.ok) {
    const payload = (await res.json().catch(() => undefined)) as ApiEnvelope<unknown> | undefined;
    const message = payload?.message || (typeof payload?.data === "string" ? payload.data : undefined);
    const error = new ApiError(
      res.status,
      message || `Request failed with status ${res.status}`,
    );
    if (res.status === 401 && retryAfterRefresh && !endpoint.endsWith('/auth/refresh')) {
      const refreshResult = await refreshAuthenticatedSession();
      if (refreshResult === 'refreshed') return fetchApi<T>(endpoint, options, false);

      // A failed refresh means the browser no longer has a valid session.
      // Redirect only in that case. If the retry below still receives 401,
      // the session has been renewed successfully and the response belongs to
      // the specific endpoint's authorization rules—not the whole session.
      // A temporary throttle must never erase a valid session; callers can
      // retry once its short server window has elapsed.
      if (refreshResult === 'invalid' && typeof window !== 'undefined' && !window.location.pathname.startsWith('/auth/')) {
        await redirectToLoginAfterUnauthorizedResponse();
      }
    }
    throw error;
  }

  if (res.status === 204 || res.headers.get("content-length") === "0") {
    return undefined as T;
  }

  const payload = (await res.json()) as T | ApiEnvelope<T>;
  return isApiEnvelope<T>(payload) ? (payload.data as T) : payload;
}
