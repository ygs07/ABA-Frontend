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
let refreshSessionPromise: Promise<boolean> | null = null;

function cookieValue(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  return document.cookie
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

async function refreshAuthenticatedSession(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (refreshSessionPromise) return refreshSessionPromise;

  refreshSessionPromise = (async () => {
    try {
      const refreshResponse = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
      });
      if (!refreshResponse.ok) return false;

      const refreshPayload = (await refreshResponse.json()) as { access_token?: string; data?: { access_token?: string } };
      const token = refreshPayload.access_token ?? refreshPayload.data?.access_token;
      const role = cookieValue('aba_auth_role');
      if (!token || !role) return false;

      const sessionResponse = await fetch('/api/v1/auth/session', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, role: decodeURIComponent(role), rememberMe: true }),
      });
      return sessionResponse.ok;
    } catch {
      return false;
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
      const refreshed = await refreshAuthenticatedSession();
      if (refreshed) return fetchApi<T>(endpoint, options, false);
    }
    if (res.status === 401 && typeof window !== 'undefined' && !window.location.pathname.startsWith('/auth/')) {
      await redirectToLoginAfterUnauthorizedResponse();
    }
    throw error;
  }

  if (res.status === 204 || res.headers.get("content-length") === "0") {
    return undefined as T;
  }

  const payload = (await res.json()) as T | ApiEnvelope<T>;
  return isApiEnvelope<T>(payload) ? (payload.data as T) : payload;
}
