"use client";

import { useState } from "react";

/** Client-side pagination over a list. The page is clamped if the list shrinks. */
export function usePagination<T>(items: T[], pageSize: number) {
  const [requested, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(Math.max(1, requested), totalPages);
  const start = (page - 1) * pageSize;
  return {
    page,
    totalPages,
    pageItems: items.slice(start, start + pageSize),
    from: items.length ? start + 1 : 0,
    to: Math.min(start + pageSize, items.length),
    total: items.length,
    setPage,
  };
}

/** Page numbers with ellipses: 1 … 4 5 6 … 12 */
function pageList(page: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

export default function Pagination({
  page,
  totalPages,
  from,
  to,
  total,
  onChange,
  label = "items",
}: {
  page: number;
  totalPages: number;
  from: number;
  to: number;
  total: number;
  onChange: (page: number) => void;
  label?: string;
}) {
  if (total === 0) return null;
  const btn = "min-w-9 rounded-lg border px-2.5 py-1.5 text-sm transition disabled:opacity-30";
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-zinc-500">
        Showing {from}-{to} of {total} {label}
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button className={`${btn} border-zinc-700 hover:bg-zinc-800`} disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
            ‹ Prev
          </button>
          {pageList(page, totalPages).map((p, i) =>
            p === "…" ? (
              <span key={`e${i}`} className="px-1 text-zinc-500">
                …
              </span>
            ) : (
              <button
                key={p}
                onClick={() => onChange(p)}
                aria-current={p === page ? "page" : undefined}
                className={`${btn} ${p === page ? "border-amber-400 bg-amber-400/15 text-amber-200" : "border-zinc-700 hover:bg-zinc-800"}`}
              >
                {p}
              </button>
            )
          )}
          <button className={`${btn} border-zinc-700 hover:bg-zinc-800`} disabled={page === totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
            Next ›
          </button>
        </div>
      )}
    </nav>
  );
}
