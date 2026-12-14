"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import PracticeHistory from "../components/PracticeHistory";
import RecoveryCode from "../components/RecoveryCode";
import { mastery, streak } from "../lib/coach";
import { accounts, useAuth } from "../lib/auth";
import { actions, getProgress, isPaused, pausedSince, useAppState, useHydrated } from "../lib/store";
import { deleteAccount, logout, useSyncStatus } from "../lib/sync";

const SYNC_TEXT = {
  saving: "Saving…",
  saved: "✓ All progress saved to your account",
  offline: "Offline: changes will be saved when you reconnect",
  error: "Couldn't save just now. It will retry on your next change.",
  off: "",
};

export default function AccountPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const state = useAppState();
  const { session, accountsEnabled } = useAuth();
  const sync = useSyncStatus();

  const [confirmRestart, setConfirmRestart] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [codeOpen, setCodeOpen] = useState(false);
  const [codePassword, setCodePassword] = useState("");
  const [codeError, setCodeError] = useState("");
  const [newCode, setNewCode] = useState("");

  if (!hydrated) return null;

  async function regenerateCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setCodeError("");
    try {
      setNewCode((await accounts.newRecoveryCode(codePassword)).recoveryCode);
      setCodePassword("");
    } catch (err) {
      setCodeError(err instanceof Error ? err.message : "Couldn't create a new code");
    } finally {
      setBusy(false);
    }
  }

  const { profile } = state;
  const paused = isPaused(state);
  const since = pausedSince(state);
  const topics = Object.keys(state.progress);
  const solved = Object.values(state.progress).reduce((n, p) => n + (p.problemsSolved?.length ?? 0), 0);
  const mastered = topics.filter((t) => mastery(getProgress(state, t)) >= 70).length;
  const roadmapDone = profile ? profile.roadmap.filter((r) => getProgress(state, r.topic).lessonDone).length : 0;

  async function doLogout() {
    setBusy(true);
    await logout();
    router.push("/");
  }

  async function doDelete(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await deleteAccount(password);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't delete the account");
      setBusy(false);
    }
  }

  const card = "rounded-2xl border border-zinc-800 bg-zinc-900 p-6";
  const btn = "rounded-lg border border-zinc-700 px-4 py-2 text-sm font-semibold hover:bg-zinc-800 disabled:opacity-50";

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 p-6">
      {/* Who am I */}
      <section className={card}>
        {session ? (
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-indigo-500 text-2xl font-bold text-black">
              {session.user.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-bold">{session.user.name}</h1>
              <p className="text-sm text-zinc-400">{session.user.email}</p>
              {SYNC_TEXT[sync] && <p className="mt-1 text-xs text-zinc-500">{SYNC_TEXT[sync]}</p>}
            </div>
            <button onClick={doLogout} disabled={busy} className={btn}>
              Log out
            </button>
          </div>
        ) : (
          <div>
            <h1 className="mb-1 text-2xl font-bold">You&apos;re learning as a guest</h1>
            <p className="text-zinc-400">
              Your progress is saved in this browser only. Clearing your browser data or switching devices will lose it.
            </p>
            {accountsEnabled && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/signup" className="rounded-lg bg-amber-400 px-5 py-2.5 font-semibold text-black hover:bg-amber-300">
                  Create a free account to save it
                </Link>
                <Link href="/login" className="rounded-lg border border-zinc-700 px-5 py-2.5 font-semibold hover:bg-zinc-800">
                  I already have an account
                </Link>
              </div>
            )}
          </div>
        )}
      </section>

      {/* The journey */}
      <section className={card}>
        <h2 className="mb-1 text-xl font-bold">Your journey</h2>
        {!profile ? (
          <div>
            <p className="mb-4 text-zinc-400">You haven&apos;t started yet. Take the 2-minute assessment and Madhav will build your roadmap.</p>
            <Link href="/?start=1" className="rounded-lg bg-amber-400 px-5 py-2.5 font-semibold text-black">
              Start my journey
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-zinc-400">
              {profile.goal} · {profile.level} · {profile.language} · {roadmapDone}/{profile.roadmap.length} lessons · {solved} solved ·{" "}
              {mastered} mastered · 🔥 {streak(state.activityDays, state.pauses)}-day streak
            </p>

            {/* Resume */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-zinc-950 p-4">
              <div>
                <p className="font-semibold">▶ Continue where you left off</p>
                <p className="text-sm text-zinc-400">{state.last ? state.last.label : "Your dashboard and today's plan"}</p>
              </div>
              <button
                onClick={() => {
                  if (paused) actions.resume();
                  router.push(state.last?.href ?? "/dashboard");
                }}
                className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-black hover:bg-amber-300"
              >
                {paused ? "Resume & continue" : "Continue"}
              </button>
            </div>

            {/* Pause */}
            <div id="pause" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-zinc-950 p-4">
              <div className="max-w-md">
                <p className="font-semibold">{paused ? "⏸ Journey paused" : "⏸ Pause my journey"}</p>
                <p className="text-sm text-zinc-400">
                  {paused
                    ? `Paused since ${new Date(since!).toLocaleDateString()}. Your streak and revision schedule are frozen until you resume.`
                    : "Taking a break for exams or a holiday? Pausing freezes your streak and revision schedule, so nothing piles up."}
                </p>
              </div>
              {paused ? (
                <button
                  onClick={() => {
                    actions.resume();
                    router.push(state.last?.href ?? "/dashboard");
                  }}
                  className="rounded-lg bg-green-500 px-4 py-2 text-sm font-semibold text-black"
                >
                  Resume journey
                </button>
              ) : (
                <button onClick={() => actions.pause()} className={btn}>
                  Pause
                </button>
              )}
            </div>

            {/* Retake */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-zinc-950 p-4">
              <div className="max-w-md">
                <p className="font-semibold">🧭 Retake the assessment</p>
                <p className="text-sm text-zinc-400">
                  Goals or level changed? Get a new roadmap. Your progress, solved problems and mistake journal are kept.
                </p>
              </div>
              <Link href="/?start=1" className={btn}>
                Retake
              </Link>
            </div>

            {/* Start over */}
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="max-w-md">
                  <p className="font-semibold text-red-200">↺ Start over from scratch</p>
                  <p className="text-sm text-zinc-400">
                    Erases your roadmap, progress, streak and mistake journal{session ? " from your account" : ""}. Your account stays.
                  </p>
                </div>
                {!confirmRestart && (
                  <button onClick={() => setConfirmRestart(true)} className="rounded-lg border border-red-500/40 px-4 py-2 text-sm font-semibold text-red-300 hover:bg-red-500/10">
                    Start over
                  </button>
                )}
              </div>
              {confirmRestart && (
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-zinc-950 p-3">
                  <p className="flex-1 text-sm text-red-200">This can&apos;t be undone. Erase your whole journey and start again?</p>
                  <button onClick={() => setConfirmRestart(false)} className={btn}>
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      actions.startOver();
                      router.push("/?start=1");
                    }}
                    className="rounded-lg bg-red-500 px-4 py-2 text-sm font-semibold text-black"
                  >
                    Yes, start over
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <PracticeHistory progress={state.progress} />

      {session && (
        <section className={card}>
          <h2 className="mb-1 text-xl font-bold">🔑 Recovery code</h2>
          <p className="mb-4 text-sm text-zinc-400">
            Lets you reset your password on the &quot;Forgot password?&quot; page. Lost it? Make a new one: the old code
            stops working.
          </p>
          {newCode ? (
            <RecoveryCode
              code={newCode}
              doneLabel="Done"
              onDone={() => {
                setNewCode("");
                setCodeOpen(false);
              }}
            />
          ) : !codeOpen ? (
            <button onClick={() => setCodeOpen(true)} className={btn}>
              Create a new recovery code
            </button>
          ) : (
            <form onSubmit={regenerateCode} className="flex flex-wrap gap-2">
              <input
                type="password"
                value={codePassword}
                onChange={(e) => setCodePassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="Confirm your password"
                className="min-w-56 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 outline-none focus:border-amber-400"
              />
              <button type="button" onClick={() => setCodeOpen(false)} className={btn}>
                Cancel
              </button>
              <button disabled={busy || !codePassword} className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-black disabled:opacity-50">
                Create code
              </button>
              {codeError && <p className="w-full text-sm text-red-300">{codeError}</p>}
            </form>
          )}
        </section>
      )}

      {/* Danger zone */}
      {session && (
        <section className={card}>
          <h2 className="mb-1 text-xl font-bold">Account</h2>
          <p className="mb-4 text-sm text-zinc-400">
            Logging out saves everything and clears it from this device. Log back in anywhere to continue.
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={doLogout} disabled={busy} className={btn}>
              Log out
            </button>
            {!confirmDelete && (
              <button onClick={() => setConfirmDelete(true)} className="rounded-lg px-4 py-2 text-sm text-zinc-500 hover:text-red-300">
                Delete my account
              </button>
            )}
          </div>
          {confirmDelete && (
            <form onSubmit={doDelete} className="mt-4 space-y-3 rounded-lg border border-red-500/30 bg-red-500/5 p-4">
              <p className="text-sm text-red-200">
                This permanently deletes your account and your saved journey. It can&apos;t be undone. Enter your password to confirm.
              </p>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="Your password"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2.5 outline-none focus:border-red-400"
              />
              {error && <p className="text-sm text-red-300">{error}</p>}
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirmDelete(false)} className={btn}>
                  Cancel
                </button>
                <button disabled={busy || !password} className="rounded-lg bg-red-500 px-4 py-2 text-sm font-semibold text-black disabled:opacity-50">
                  Delete forever
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </main>
  );
}
