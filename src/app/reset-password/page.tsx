"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import AuthShell, { inputClass, primaryButton } from "../components/AuthShell";
import { accounts } from "../lib/auth";

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPassword />
    </Suspense>
  );
}

function ResetPassword() {
  // Captured once: the URL is cleaned below, which also clears useSearchParams.
  const fromUrl = useSearchParams().get("token") ?? "";
  const [token] = useState(fromUrl);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  // Keep the one-time token out of the address bar, history and Referer headers.
  useEffect(() => {
    if (token) window.history.replaceState(null, "", "/reset-password");
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    setError("");
    try {
      await accounts.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthShell title="Password changed ✓" subtitle="You've been logged out everywhere for safety.">
        <Link href="/login" className={`${primaryButton} block text-center`}>
          Log in with your new password
        </Link>
      </AuthShell>
    );
  }

  if (!token) {
    return (
      <AuthShell title="Reset link missing" subtitle="Open the link from your email again, or request a new one.">
        <Link href="/forgot-password" className={`${primaryButton} block text-center`}>
          Request a new link
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" subtitle="This link works once and expires 30 minutes after it was sent.">
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm text-zinc-400">New password</span>
          <input className={inputClass} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-zinc-400">Confirm new password</span>
          <input className={inputClass} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" />
        </label>
        {error && (
          <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">
            {error}{" "}
            {error.includes("expired") && (
              <Link href="/forgot-password" className="underline">
                Request a new link
              </Link>
            )}
          </p>
        )}
        <button disabled={busy} className={primaryButton}>
          {busy ? "Saving…" : "Save new password"}
        </button>
      </form>
    </AuthShell>
  );
}
