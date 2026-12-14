import Link from "next/link";

/** Centered card layout shared by the login, sign-up and password reset pages. */
export default function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.12),transparent_60%)] p-6">
      <Link href="/" className="mb-8 flex items-center gap-2 text-lg font-bold">
        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-to-br from-amber-400 to-orange-500 text-black">
          M
        </span>
        DSA AI Coach
      </Link>
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/80 p-8">
        <h1 className="mb-1 text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mb-6 text-sm text-zinc-400">{subtitle}</p>}
        {children}
      </div>
      <Link href="/login" className="mt-6 text-sm text-zinc-500 hover:text-zinc-300">
        ← Back to log in
      </Link>
    </main>
  );
}

export const inputClass =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-3 outline-none transition focus:border-amber-400";
export const primaryButton =
  "w-full rounded-lg bg-amber-400 py-3 font-semibold text-black transition hover:bg-amber-300 disabled:opacity-50";
