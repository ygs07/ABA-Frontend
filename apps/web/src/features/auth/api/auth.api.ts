import { API_MODE, fetchApi } from "@/lib/api";
import {
  LoginInput,
  ForgotPasswordInput,
  ResetPasswordInput,
  SignupInput,
} from "../schemas";
import { LoginResponse, User, UserRole } from "../types";

// Mock delays
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type BackendRole = { name?: string };
type BackendUser = {
  id: number | string;
  first_name: string;
  middle_name?: string | null;
  last_name: string;
  username?: string;
  email: string;
  phone?: string | null;
  user_type?: { name?: string } | null;
  roles?: BackendRole[];
  merchantOnboarding?: { status: number; rejectionReason?: string | null } | null;
  createdAt?: string;
  created_at?: string;
};

const USER_ROLES: readonly UserRole[] = [
  "Super Admin",
  "Admin",
  "Read Only Administrator",
  "Analytics",
  "Customer",
  "Merchant",
  "Vendor",
  "Marketer",
  "Merchant user",
  "Auditor",
  "Staff",
];

function asUserRole(value: string | undefined): UserRole | undefined {
  if (value === "Vendor") return "Merchant";
  if (value === 'Super Administrator') return 'Super Admin';
  if (value === 'Administrator') return 'Admin';
  return USER_ROLES.includes(value as UserRole) ? (value as UserRole) : undefined;
}

function toUser(user: BackendUser): User {
  const roles = (user.roles ?? [])
    .map((role) => asUserRole(role.name))
    .filter((role): role is UserRole => Boolean(role));
  const userType = asUserRole(user.user_type?.name);

  return {
    id: String(user.id),
    name: [user.first_name, user.middle_name, user.last_name]
      .filter(Boolean)
      .join(" "),
    firstName: user.first_name,
    lastName: user.last_name,
    username: user.username,
    email: user.email,
    phone: user.phone ?? undefined,
    roles,
    userType,
    status: "Active",
    twoFactorEnabled: false,
    createdAt: user.createdAt ?? user.created_at ?? new Date().toISOString(),
    merchantOnboardingStatus: user.merchantOnboarding?.status,
    merchantOnboardingRejectionReason: user.merchantOnboarding?.rejectionReason,
  };
}

/**
 * Checks the server session and renews an expired access token when a valid
 * refresh cookie is still present. This is used by public UI such as the
 * storefront header to remove stale persisted user metadata after a session
 * has genuinely ended.
 */
export async function getAuthenticatedUser(): Promise<User | null | undefined> {
  if (API_MODE === 'mock') return null;
  try {
    const profile = await fetchApi<BackendUser>('/api/v1/auth/me');
    return toUser(profile);
  } catch (error) {
    // fetchApi has already attempted refresh for a 401. Treat only a final
    // authorization failure as a finished session; keep the UI intact for
    // transient API/network failures.
    if (error instanceof Error && 'status' in error) {
      const status = (error as { status?: number }).status;
      if (status === 401 || status === 403) return null;
    }
    return undefined;
  }
}

export const login = async (data: LoginInput): Promise<LoginResponse> => {
  console.log("API_MODE:", API_MODE);
  if (API_MODE !== "mock") {
    const { access_token, redirect_to_account } = await fetchApi<{
      access_token: string;
      redirect_to_account?: boolean;
    }>("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: data.identifier,
        password: data.password,
        rememberMe: Boolean(data.rememberMe),
      }),
    });

    const profile = await fetchApi<BackendUser>("/api/v1/auth/me", {
      headers: { Authorization: `Bearer ${access_token}` },
    });

    return {
      token: access_token,
      user: toUser(profile),
      redirectToAccount: Boolean(redirect_to_account),
    };
  }

  await delay(800);
  if (data.identifier === "locked@buynigeria.example.com") {
    throw new Error(
      "Account locked. Try again in 15 minutes or reset your password",
    );
  }
  if (data.identifier === "suspended@buynigeria.example.com") {
    throw new Error("Your account is suspended. Contact your administrator");
  }
  if (data.identifier === "wrong@buynigeria.example.com") {
    throw new Error("Email/phone or password is incorrect");
  }

  return {
    token: "mock-jwt-token-123",
    user: {
      id: "usr-1",
      name: "Admin User",
      email: data.identifier,
      roles: ["Admin"],
      status: "Active",
      twoFactorEnabled: false,
      createdAt: new Date().toISOString(),
    },
    requires2FA: data.identifier === "2fa@buynigeria.example.com",
  };
};

export async function persistAuthSession(
  token: string,
  role: string,
  rememberMe = false,
): Promise<void> {
  const response = await fetch('/api/v1/auth/session', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, role, rememberMe }),
  });

  if (!response.ok) {
    throw new Error('Unable to establish your secure session. Please try again.');
  }
}

export async function clearAuthSession(): Promise<void> {
  await fetch('/api/v1/auth/session', {
    method: 'DELETE',
    credentials: 'include',
  });
}

export function getUserHome(user: User): string {
  switch (user.userType) {
    case "Customer":
      return "/portal/dashboard";
    case "Marketer":
      return "/erp/referrals";
    default:
      return "/erp/dashboard";
  }
}

export const signup = async (data: SignupInput): Promise<LoginResponse> => {
  if (API_MODE === "mock") {
    await delay(800);
    return {
      token: 'mock-jwt-token-123',
      user: {
        id: `customer-${Date.now()}`,
        name: `${data.first_name} ${data.last_name}`,
        firstName: data.first_name,
        lastName: data.last_name,
        email: data.email,
        roles: ['Customer'],
        userType: 'Customer',
        status: 'Active',
        twoFactorEnabled: false,
        createdAt: new Date().toISOString(),
      },
    };
  }

  const { access_token } = await fetchApi<{ access_token: string }>("/api/v1/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...data,
      referralCode: data.referralCode || undefined,
    }),
  });
  const profile = await fetchApi<BackendUser>('/api/v1/auth/me', {
    headers: { Authorization: `Bearer ${access_token}` },
  });
  return { token: access_token, user: toUser(profile) };
};

export const logout = async (): Promise<void> => {
  if (API_MODE === "mock") return;

  await fetchApi<void>("/api/v1/auth/logout", { method: "POST" });
};

export const forgotPassword = async (
  data: ForgotPasswordInput,
): Promise<void> => {
  if (API_MODE === 'mock') {
    await delay(800);
    return;
  }
  await fetchApi<void>('/api/v1/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
};

export const resetPassword = async (
  data: ResetPasswordInput,
  token: string,
): Promise<void> => {
  if (API_MODE === 'mock') {
    await delay(800);
    if (token === 'expired') throw new Error('Token is expired or invalid');
    return;
  }
  await fetchApi<void>('/api/v1/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password: data.password }),
  });
};
