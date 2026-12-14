"use client";

/**
 * Keeps the learner's journey in their account. Local state stays the source of truth while
 * using the app (instant, works offline); every change is pushed to the server after a short
 * debounce, and on load the newer copy wins.
 */
import { useSyncExternalStore } from "react";
import { accounts, getSession, HttpError, setSession, type Session } from "./auth";
import { actions, getState, subscribe, type AppState } from "./store";

export type SyncStatus = "off" | "saving" | "saved" | "offline" | "error";

const OWNER = "dsa-ai-owner"; // whose journey the local copy belongs to: a user id, or "guest"
const DIRTY = "dsa-ai-dirty"; // local changes not yet saved to the account
const SYNCED_AT = "dsa-ai-synced-at"; // server updatedAt of the copy we have
const DEBOUNCE_MS = 1500;

let status: SyncStatus = "off";
const statusListeners = new Set<() => void>();
function setStatus(s: SyncStatus) {
  status = s;
  statusListeners.forEach((l) => l());
}
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      statusListeners.add(l);
      return () => statusListeners.delete(l);
    },
    () => status,
    () => "off"
  );
}

const ls = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

/** Lessons are large and can be regenerated, so they stay on the device. */
function payload(s: AppState) {
  const { lessons: _lessons, ...rest } = s;
  void _lessons;
  return rest;
}

function hasJourney(s: AppState) {
  return !!s.profile || Object.keys(s.progress).length > 0;
}

let applyingRemote = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let unsubscribe: (() => void) | undefined;
let inflight: Promise<void> | null = null;

function applyRemote(data: Record<string, unknown>, updatedAt: number | null, keepLessons: boolean) {
  applyingRemote = true;
  try {
    actions.replace({ ...(data as Partial<AppState>), lessons: keepLessons ? getState().lessons : {} });
  } finally {
    applyingRemote = false;
  }
  ls.set(DIRTY, "0");
  if (updatedAt) ls.set(SYNCED_AT, String(updatedAt));
}

async function push(keepalive = false): Promise<void> {
  if (!getSession()) return;
  if (inflight) await inflight; // keep pushes ordered
  inflight = (async () => {
    setStatus("saving");
    try {
      const { updatedAt } = await accounts.putState(payload(getState()), keepalive);
      ls.set(SYNCED_AT, String(updatedAt));
      ls.set(DIRTY, "0");
      setStatus("saved");
    } catch (e) {
      if (e instanceof HttpError && e.status === 401) return handleExpired();
      setStatus(e instanceof HttpError && e.status === 0 ? "offline" : "error");
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

function schedule() {
  if (applyingRemote || !getSession()) return;
  ls.set(DIRTY, "1");
  clearTimeout(timer);
  timer = setTimeout(() => void push(), DEBOUNCE_MS);
}

/** Save now, e.g. when the tab is hidden or before logging out. */
export async function flush(keepalive = false) {
  clearTimeout(timer);
  if (getSession() && ls.get(DIRTY) === "1") await push(keepalive);
}

function onHidden() {
  if (document.visibilityState === "hidden") void flush(JSON.stringify(payload(getState())).length < 60_000);
}

function onOnline() {
  if (ls.get(DIRTY) === "1") void push();
}

function startAutoSync() {
  stopAutoSync();
  unsubscribe = subscribe(schedule);
  document.addEventListener("visibilitychange", onHidden);
  window.addEventListener("online", onOnline);
}

function stopAutoSync() {
  unsubscribe?.();
  unsubscribe = undefined;
  clearTimeout(timer);
  document.removeEventListener("visibilitychange", onHidden);
  window.removeEventListener("online", onOnline);
}

function handleExpired() {
  // Keep the local copy (it's theirs); it will be reconciled at the next login.
  stopAutoSync();
  setSession(null);
  setStatus("off");
}

/**
 * Called right after logging in or signing up.
 * - Account already has a journey: load it (it replaces any guest progress on this device).
 * - New/empty account: keep the guest progress from this device and save it to the account.
 */
export async function connectAccount(session: Session): Promise<{ loaded: boolean }> {
  setSession(session);
  const owner = ls.get(OWNER);
  const local = getState();
  const remote = await accounts.getState();
  let loaded = false;
  if (remote.data) {
    applyRemote(remote.data, remote.updatedAt, owner === session.user.id);
    loaded = true;
  } else if (hasJourney(local) && owner !== null && owner !== "guest" && owner !== session.user.id) {
    actions.reset(); // someone else's journey on a shared device: never copy it into this account
  }
  ls.set(OWNER, session.user.id);
  startAutoSync();
  if (!loaded) await push();
  else setStatus("saved");
  return { loaded };
}

/** On app start: validate the session and bring this device up to date. */
export async function resumeSession(): Promise<void> {
  const session = getSession();
  if (!session) return;
  try {
    const { user } = await accounts.me(); // refreshes the access token if it expired while away
    const current = getSession();
    if (current) setSession({ ...current, user });
    const owner = ls.get(OWNER);
    if (owner && owner !== user.id) {
      // Local copy isn't this user's (shouldn't happen, but never mix journeys).
      return void (await connectAccount({ ...(getSession() ?? session), user }));
    }
    ls.set(OWNER, user.id);
    startAutoSync();
    const remote = await accounts.getState();
    const syncedAt = Number(ls.get(SYNCED_AT) ?? 0);
    const dirty = ls.get(DIRTY) === "1";
    if (remote.data && (remote.updatedAt ?? 0) > syncedAt && !dirty) {
      applyRemote(remote.data, remote.updatedAt, true); // changed on another device
      setStatus("saved");
    } else if (dirty || !remote.data) {
      await push();
    } else {
      setStatus("saved");
    }
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) handleExpired();
    else setStatus("offline");
  }
}

/** Save, end the session on the server, and clear this device so the next person starts fresh. */
export async function logout() {
  const session = getSession();
  try {
    await flush();
    if (session) await accounts.logout(session.refreshToken); // ends this device's refresh token
  } catch {}
  stopAutoSync();
  setSession(null);
  applyingRemote = true;
  try {
    actions.reset();
  } finally {
    applyingRemote = false;
  }
  ls.set(OWNER, "guest");
  ls.set(DIRTY, "0");
  ls.set(SYNCED_AT, "0");
  setStatus("off");
}

export async function deleteAccount(password: string) {
  await accounts.deleteAccount(password);
  stopAutoSync();
  setSession(null);
  actions.reset();
  ls.set(OWNER, "guest");
  ls.set(DIRTY, "0");
  ls.set(SYNCED_AT, "0");
  setStatus("off");
}

export const hasLocalJourney = () => hasJourney(getState());
export const localOwnerIsGuest = () => (ls.get(OWNER) ?? "guest") === "guest";
