import { getInternalServiceUrl } from "@/lib/internalServiceOrigin";

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
};

export type AuthSession = {
  user: AuthUser;
  memberships: Array<{ clinicId: string; role: string; isAdmin: boolean }>;
  expiresAt: string;
};

type Envelope<T> = { ok?: boolean; data?: T; error?: { message?: string } };

function getCookie(name: string) {
  if (typeof document === "undefined") return "";
  const prefix = `${encodeURIComponent(name)}=`;
  return (
    document.cookie
      .split(";")
      .map(item => item.trim())
      .find(item => item.startsWith(prefix))
      ?.slice(prefix.length) || ""
  );
}

export function getCsrfHeaders(): Record<string, string> {
  const token = decodeURIComponent(getCookie("medcortex_csrf"));
  return token ? { "X-CSRF-Token": token } : {};
}

async function authRequest<T>(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  const response = await fetch(getInternalServiceUrl("auth", path), {
    credentials: "include",
    ...init,
    headers,
  });
  const payload = (await response.json().catch(() => ({}))) as Envelope<T>;
  if (!response.ok || payload.ok === false) {
    throw new Error(payload.error?.message || "Nao foi possivel autenticar.");
  }
  return (payload.data ?? payload) as T;
}

export function fetchSession() {
  return authRequest<AuthSession | null>("/session");
}

export function login(email: string, password: string) {
  return authRequest<AuthSession>("/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function signup(input: {
  email: string;
  password: string;
  fullName: string;
  whatsappE164?: string | null;
  termsAcceptedAt: string;
}) {
  return authRequest<AuthSession>("/signup", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function logout() {
  return authRequest<void>("/logout", {
    method: "POST",
    headers: getCsrfHeaders(),
  });
}

export function bootstrapAdmin(input: {
  email: string;
  password: string;
  fullName: string;
  clinicName: string;
  termsAcceptedAt?: string | null;
}) {
  const bootstrapToken =
    typeof window === "undefined"
      ? ""
      : window.sessionStorage.getItem("cc_bootstrap_token") || "";
  return authRequest<AuthSession>("/bootstrap", {
    method: "POST",
    headers: bootstrapToken ? { "X-Bootstrap-Token": bootstrapToken } : {},
    body: JSON.stringify(input),
  });
}

export function requestPasswordReset(email: string) {
  return authRequest<{ token?: string }>("/password-reset/request", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function confirmPasswordReset(token: string, password: string) {
  return authRequest<void>("/password-reset/confirm", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

export function acceptInvitation(token: string, password: string) {
  return authRequest<void>("/invitations/accept", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}
