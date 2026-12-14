"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccountButton } from "./AccountSync";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/explore", label: "Visualize a problem" },
  { href: "/account", label: "My journey" },
];

export default function NavBar() {
  const path = usePathname();
  if (["/", "/login", "/signup", "/forgot-password", "/reset-password"].includes(path)) return null;
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-800 bg-black/80 backdrop-blur">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <Link href="/dashboard" className="flex items-center gap-2 font-bold">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-amber-400 to-orange-500 text-sm text-black">
            M
          </span>
          DSA AI Coach
        </Link>
        <div className="flex items-center gap-1">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-lg px-3 py-1.5 text-sm ${l.href === "/dashboard" ? "" : "hidden md:inline-block"} ${path === l.href ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"}`}
            >
              {l.label}
            </Link>
          ))}
          <span className="mx-2 h-6 w-px bg-zinc-800" />
          <AccountButton />
        </div>
      </nav>
    </header>
  );
}

export function Loading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-zinc-700 border-t-amber-400" />
      <p className="text-xl font-semibold">{title}</p>
      {subtitle && <p className="text-zinc-400">{subtitle}</p>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-red-200">
      <p className="mb-3">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="rounded-lg bg-red-500/20 px-4 py-2 text-sm hover:bg-red-500/30">
          Try again
        </button>
      )}
    </div>
  );
}
