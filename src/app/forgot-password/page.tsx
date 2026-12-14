"use client";

import Link from "next/link";
import { useState } from "react";
import AuthShell, { inputClass, primaryButton } from "../components/AuthShell";
import RecoveryCode from "../components/RecoveryCode";
import { accounts, useAuth } from "../lib/auth";

type Method = "email" | "code";

export default function ForgotPasswordPage() {
  const { accountsEnabled, emailResetEnabled } = useAuth();
  const [chosen, setMethod] = useState<Method | null>(null);
  const method: Method = chosen ?? (emailResetEnabled ? "email" : "code");

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [newCode, setNewCode] = useState("");
  const [done, setDone] = useState(false);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const sendLink = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => setSent((await accounts.forgotPassword(email.trim())).message));
  };

  const resetWithCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return setError("The two passwords don't match.");
    run(async () => setNewCode((await accounts.resetWithRecoveryCode(email.trim(), code, password)).recoveryCode));
  };

  if (accountsEnabled === false) {
    return (
      <AuthShell title="Forgot password">
        <p className="rounded-lg bg-zinc-800 p-4 text-sm text-zinc-300">
          Accounts aren&apos;t available on this server yet, so there&apos;s no password to reset.
        </p>
      </AuthShell>
    );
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

  if (newCode) {
    return (
      <AuthShell title="Password changed ✓" subtitle="Your old recovery code no longer works. Here is your new one.">
        <RecoveryCode code={newCode} doneLabel="Continue to log in" onDone={() => setDone(true)} />
      </AuthShell>
    );
  }

  const tab = (m: Method, label: string) => (
    <button
      type="button"
      onClick={() => {
        setMethod(m);
        setError("");
      }}
      className={`flex-1 rounded-md px-3 py-2 text-sm ${method === m ? "bg-zinc-700 text-white" : "text-zinc-400 hover:text-white"}`}
    >
      {label}
    </button>
  );

  return (
    <AuthShell title="Forgot your password?" subtitle="No problem. Choose how you'd like to reset it.">
      {emailResetEnabled && (
        <div className="mb-6 flex gap-1 rounded-lg border border-zinc-700 p-1">
          {tab("email", "✉️ Email me a link")}
          {tab("code", "🔑 Use recovery code")}
        </div>
      )}

      {method === "email" ? (
        sent ? (
          <div className="space-y-4">
            <p className="rounded-lg border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-100">{sent}</p>
            <p className="text-sm text-zinc-400">
              Check your inbox and spam folder. No email? You can{" "}
              <button onClick={() => setSent("")} className="text-amber-300 underline">
                try again
              </button>{" "}
              or use your recovery code.
            </p>
          </div>
        ) : (
          <form onSubmit={sendLink} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm text-zinc-400">Your account email</span>
              <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
            {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
            <button disabled={busy} className={primaryButton}>
              {busy ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )
      ) : (
        <form onSubmit={resetWithCode} className="space-y-4">
          {!emailResetEnabled && (
            <p className="rounded-lg bg-zinc-800/70 p-3 text-sm text-zinc-300">
              Use the recovery code you saved when you created your account.
            </p>
          )}
          <label className="block">
            <span className="mb-1 block text-sm text-zinc-400">Your account email</span>
            <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-zinc-400">Recovery code</span>
            <input
              className={`${inputClass} font-mono uppercase tracking-widest`}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              placeholder="XXXX-XXXX-XXXX-XXXX"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-zinc-400">New password</span>
            <input className={inputClass} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-zinc-400">Confirm new password</span>
            <input className={inputClass} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" />
          </label>
          {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
          <button disabled={busy} className={primaryButton}>
            {busy ? "Resetting…" : "Reset password"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
