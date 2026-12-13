"use client";

/**
 * The learner's account session. The token lives in localStorage; the server can revoke it
 * (logout, account deletion), after which requests get 401 and we drop it.
 */
import { useSyncExternalStore } from "react";
import { API_URL } from "./api";

export type User = { id: string; email: string; name: string };
export type Session = { token: string; user: User };

const KEY = "dsa-ai-auth";

type AuthState = {
  session: Session | null;
  /** null until the server says whether accounts are available. */
  accountsEnabled: boolean | null;
};

let state: AuthState | null = null;
const listeners = new Set<() => void>();
const SERVER: AuthState = { session: null, accountsEnabled: null };

function load(): AuthState {
  if (state) return state;
  let session: Session | null = null;
  try {
    const raw = localStorage.getItem(KEY);
    session = raw ? (JSON.parse(raw) as Session) : null;
  } catch {}
  state = { session, accountsEnabled: null };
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
export const setAccountsEnabled = (accountsEnabled: boolean) => set({ accountsEnabled });

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const session = getSession();
  const headers: Record<string, string> = {};
  if (init.json !== undefined) headers["Content-Type"] = "application/json";
  if (session) headers.Authorization = `Bearer ${session.token}`;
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

export const accounts = {
  config: () => request<{ accountsEnabled: boolean }>("/auth/config"),
  signup: (name: string, email: string, password: string) =>
    request<Session>("/auth/signup", { method: "POST", json: { name, email, password } }),
  login: (email: string, password: string) => request<Session>("/auth/login", { method: "POST", json: { email, password } }),
  logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST" }),
  me: () => request<{ user: User }>("/auth/me"),
  deleteAccount: (password: string) => request<{ ok: boolean }>("/auth/delete-account", { method: "POST", json: { password } }),
  getState: () => request<{ data: Record<string, unknown> | null; updatedAt: number | null }>("/state"),
  putState: (data: unknown, keepalive = false) =>
    request<{ updatedAt: number }>("/state", { method: "PUT", json: { data }, keepalive }),
};
