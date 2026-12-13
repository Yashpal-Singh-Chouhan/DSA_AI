"use client";

import Link from "next/link";
import { useEffect } from "react";
import { accounts, setAccountsEnabled, useAuth } from "../lib/auth";
import { resumeSession, useSyncStatus } from "../lib/sync";

/** Mounted once in the layout: checks the server's account support and restores the session. */
export default function AccountSync() {
  useEffect(() => {
    accounts
      .config()
      .then((c) => setAccountsEnabled(c.accountsEnabled))
      .catch(() => setAccountsEnabled(false));
    void resumeSession();
  }, []);
  return null;
}

const STATUS = {
  saving: { dot: "bg-amber-400 animate-pulse", text: "Saving…" },
  saved: { dot: "bg-green-400", text: "Saved to your account" },
  offline: { dot: "bg-zinc-500", text: "Offline: will save when you're back" },
  error: { dot: "bg-red-400", text: "Couldn't save. Retrying on your next change." },
  off: { dot: "bg-zinc-600", text: "" },
};

/** Right side of the navbar: who you are, whether progress is saved, and the way to your account. */
export function AccountButton() {
  const { session, accountsEnabled } = useAuth();
  const sync = useSyncStatus();

  if (session) {
    const s = STATUS[sync];
    return (
      <Link
        href="/account"
        title={s.text || "Your account"}
        className="flex items-center gap-2 rounded-full border border-zinc-700 py-1 pl-1 pr-3 text-sm hover:bg-zinc-800"
      >
        <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-indigo-500 font-bold text-black">
          {session.user.name.slice(0, 1).toUpperCase()}
          <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-black ${s.dot}`} />
        </span>
        <span className="hidden max-w-32 truncate sm:inline">{session.user.name}</span>
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Link href="/account" className="hidden text-xs text-zinc-500 hover:text-zinc-300 md:inline">
        Guest · saved on this device
      </Link>
      {accountsEnabled && (
        <>
          <Link href="/login" className="rounded-lg px-3 py-1.5 text-sm text-zinc-300 hover:text-white">
            Log in
          </Link>
          <Link href="/signup" className="rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-semibold text-black hover:bg-amber-300">
            Sign up
          </Link>
        </>
      )}
      {accountsEnabled === false && (
        <Link href="/account" className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-800">
          My journey
        </Link>
      )}
    </div>
  );
}
