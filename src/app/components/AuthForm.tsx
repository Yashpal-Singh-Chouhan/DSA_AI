"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { accounts, toSession, useAuth } from "../lib/auth";
import { getState, useHydrated } from "../lib/store";
import { connectAccount, hasLocalJourney, localOwnerIsGuest } from "../lib/sync";
import RecoveryCode from "./RecoveryCode";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { session, accountsEnabled } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");

  const isSignup = mode === "signup";
  const guestProgress = hydrated && hasLocalJourney() && localOwnerIsGuest();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (isSignup) {
        const res = await accounts.signup(name.trim(), email.trim(), password);
        await connectAccount(toSession(res));
        setRecoveryCode(res.recoveryCode); // shown once, before moving on
        setBusy(false);
        return;
      }
      await connectAccount(toSession(await accounts.login(email.trim(), password)));
      router.push(getState().profile ? "/dashboard" : "/?start=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  const input =
    "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-3 outline-none transition focus:border-amber-400";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.12),transparent_60%)] p-6">
      <Link href="/" className="mb-8 flex items-center gap-2 text-lg font-bold">
        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-to-br from-amber-400 to-orange-500 text-black">
          M
        </span>
        DSA AI Coach
      </Link>

      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/80 p-8">
        <h1 className="mb-1 text-2xl font-bold">{isSignup ? "Create your account" : "Welcome back"}</h1>
        <p className="mb-6 text-sm text-zinc-400">
          {isSignup
            ? "Save your journey so you can pause anytime and continue on any device."
            : "Log in to pick up your journey exactly where you left off."}
        </p>

        {recoveryCode ? (
          <RecoveryCode
            code={recoveryCode}
            doneLabel={getState().profile ? "Continue my journey →" : "Start my journey →"}
            onDone={() => router.push(getState().profile ? "/dashboard" : "/?start=1")}
          />
        ) : session ? (
          <div className="space-y-4">
            <p className="text-zinc-300">
              You&apos;re logged in as <b>{session.user.name}</b> ({session.user.email}).
            </p>
            <Link href="/dashboard" className="block rounded-lg bg-amber-400 py-3 text-center font-semibold text-black">
              Continue my journey →
            </Link>
          </div>
        ) : accountsEnabled === false ? (
          <p className="rounded-lg bg-zinc-800 p-4 text-sm text-zinc-300">
            Accounts aren&apos;t available on this server yet. Your progress is saved in this browser, so you can still
            learn as a guest. <Link href="/dashboard" className="underline">Go to your dashboard</Link>
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {isSignup && (
              <label className="block">
                <span className="mb-1 block text-sm text-zinc-400">Your name</span>
                <input className={input} value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} autoComplete="name" placeholder="What should Madhav call you?" />
              </label>
            )}
            <label className="block">
              <span className="mb-1 block text-sm text-zinc-400">Email</span>
              <input className={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
            <label className="block">
              <span className="mb-1 flex items-center justify-between text-sm text-zinc-400">
                Password
                {!isSignup && (
                  <Link href="/forgot-password" className="text-amber-300 hover:underline">
                    Forgot password?
                  </Link>
                )}
              </span>
              <input
                className={input}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={isSignup ? 8 : undefined}
                autoComplete={isSignup ? "new-password" : "current-password"}
                placeholder={isSignup ? "At least 8 characters" : ""}
              />
            </label>

            {guestProgress && (
              <p className="rounded-lg border border-sky-400/30 bg-sky-400/10 p-3 text-sm text-sky-100">
                {isSignup
                  ? "✓ The progress you made as a guest on this device will be saved to your new account."
                  : "You have guest progress on this device. If your account already has a saved journey, that journey will be loaded instead."}
              </p>
            )}

            {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

            <button
              disabled={busy || accountsEnabled === null}
              className="w-full rounded-lg bg-amber-400 py-3 font-semibold text-black transition hover:bg-amber-300 disabled:opacity-50"
            >
              {busy ? "Please wait…" : isSignup ? "Create account" : "Log in"}
            </button>
          </form>
        )}

        {!session && !recoveryCode && accountsEnabled !== false && (
          <p className="mt-6 text-center text-sm text-zinc-400">
            {isSignup ? "Already have an account? " : "New here? "}
            <Link href={isSignup ? "/login" : "/signup"} className="font-semibold text-amber-300 hover:underline">
              {isSignup ? "Log in" : "Create an account"}
            </Link>
          </p>
        )}
      </div>

      <Link href="/dashboard" className="mt-6 text-sm text-zinc-500 hover:text-zinc-300">
        Continue as a guest instead
      </Link>
    </main>
  );
}
