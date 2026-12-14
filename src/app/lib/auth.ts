"use client";

/**
 * The learner's session: a short-lived JWT access token (15 min) plus a refresh token.
 * Requests refresh the access token automatically (once, shared by concurrent requests) shortly
 * before it expires or when the server says it has; if the refresh token is rejected the session
 * is over and the learner is asked to log in again.
 */
import { useSyncExternalStore } from "react";
import { API_URL } from "./api";

export type User = { id: string; email: string; name: string };
export type Session = { accessToken: string; refreshToken: string; accessExpiresAt: number; user: User };
type TokenResponse = { accessToken: string; refreshToken: string; expiresIn: number; user: User };

const KEY = "dsa-ai-auth";

type AuthState = {
  session: Session | null;
  /** null until the server says whether accounts are available. */
  accountsEnabled: boolean | null;
  emailResetEnabled: boolean;
};

let state: AuthState | null = null;
const listeners = new Set<() => void>();
const SERVER: AuthState = { session: null, accountsEnabled: null, emailResetEnabled: false };

function load(): AuthState {
  if (state) return state;
  let session: Session | null = null;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    session = parsed?.refreshToken ? (parsed as Session) : null; // older token formats: log in again
  } catch {}
  state = { session, accountsEnabled: null, emailResetEnabled: false };
  return state;
}

function set(patch: Partial<AuthState>) {
  state = { ...load(), ...patch };
  try {
    if (state.session) localStorage.setItem(KEY, JSON.stringify(state.session));
    else localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((l) => l());
}

export function useAuth(): AuthState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    load,
    () => SERVER
  );
}

export const getSession = () => load().session;
export const setSession = (session: Session | null) => set({ session });
export const setServerConfig = (c: { accountsEnabled: boolean; emailResetEnabled?: boolean }) =>
  set({ accountsEnabled: c.accountsEnabled, emailResetEnabled: !!c.emailResetEnabled });

export function toSession(t: TokenResponse): Session {
  return {
    accessToken: t.accessToken,
    refreshToken: t.refreshToken,
    accessExpiresAt: Date.now() + t.expiresIn * 1000,
    user: t.user,
  };
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function raw<T>(path: string, init: RequestInit & { json?: unknown; token?: string } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (init.json !== undefined) headers["Content-Type"] = "application/json";
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers,
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    });
  } catch {
    throw new HttpError(0, "Can't reach the server. Check your connection.");
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data.detail === "string") message = data.detail;
      else if (Array.isArray(data.detail)) message = "Please check the form: " + data.detail.map((d: { msg: string }) => d.msg).join(", ");
    } catch {}
    throw new HttpError(res.status, message);
  }
  return res.json() as Promise<T>;
}

let refreshing: Promise<Session> | null = null;

/** Exchange the refresh token for a new pair. Shared by concurrent callers (rotation is single-use). */
export function refreshSession(): Promise<Session> {
  if (refreshing) return refreshing;
  const current = getSession();
  if (!current) return Promise.reject(new HttpError(401, "Please log in."));
  refreshing = raw<TokenResponse>("/auth/refresh", { method: "POST", json: { refreshToken: current.refreshToken } })
    .then((t) => {
      const next = toSession(t);
      setSession(next);
      return next;
    })
    .catch((e) => {
      if (e instanceof HttpError && e.status === 401) setSession(null); // session is over
      throw e;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** An authenticated request: refreshes the access token when needed and retries once. */
async function authed<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  let session = getSession();
  if (!session) throw new HttpError(401, "Please log in.");
  if (session.accessExpiresAt - Date.now() < 30_000) session = await refreshSession();
  try {
    return await raw<T>(path, { ...init, token: session.accessToken });
  } catch (e) {
    if (!(e instanceof HttpError && e.status === 401)) throw e;
    session = await refreshSession(); // e.g. server restarted with a new signing key
    return raw<T>(path, { ...init, token: session.accessToken });
  }
}

export const accounts = {
  config: () => raw<{ accountsEnabled: boolean; emailResetEnabled: boolean }>("/auth/config"),
  signup: (name: string, email: string, password: string) =>
    raw<TokenResponse & { recoveryCode: string }>("/auth/signup", { method: "POST", json: { name, email, password } }),
  login: (email: string, password: string) => raw<TokenResponse>("/auth/login", { method: "POST", json: { email, password } }),
  logout: (refreshToken: string) => raw<{ ok: boolean }>("/auth/logout", { method: "POST", json: { refreshToken } }),
  me: () => authed<{ user: User }>("/auth/me"),
  deleteAccount: (password: string) => authed<{ ok: boolean }>("/auth/delete-account", { method: "POST", json: { password } }),
  forgotPassword: (email: string) => raw<{ ok: boolean; message: string }>("/auth/forgot-password", { method: "POST", json: { email } }),
  resetPassword: (token: string, password: string) =>
    raw<{ ok: boolean }>("/auth/reset-password", { method: "POST", json: { token, password } }),
  resetWithRecoveryCode: (email: string, recoveryCode: string, password: string) =>
    raw<{ ok: boolean; recoveryCode: string }>("/auth/reset-with-recovery-code", {
      method: "POST",
      json: { email, recoveryCode, password },
    }),
  newRecoveryCode: (password: string) =>
    authed<{ recoveryCode: string }>("/auth/recovery-code", { method: "POST", json: { password } }),
  getState: () => authed<{ data: Record<string, unknown> | null; updatedAt: number | null }>("/state"),
  putState: (data: unknown, keepalive = false) =>
    authed<{ updatedAt: number }>("/state", { method: "PUT", json: { data }, keepalive }),
};
