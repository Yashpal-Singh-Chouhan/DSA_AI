"use client";

import Link from "next/link";
import { useState } from "react";
import { topicHref, type AppState } from "../lib/store";
import type { Attempt } from "../types";
import Pagination, { usePagination } from "./Pagination";

type Row = Attempt & { topic: string };
type Filter = "all" | "solved" | "unsolved";

const VERDICT: Record<Attempt["verdict"], { label: string; cls: string }> = {
  correct: { label: "✓ Solved", cls: "text-green-300" },
  partially_correct: { label: "◐ Almost", cls: "text-amber-300" },
  incorrect: { label: "✗ Not yet", cls: "text-red-300" },
};
const DIFF: Record<Attempt["difficulty"], string> = { Easy: "text-green-300", Medium: "text-amber-300", Hard: "text-red-300" };

/** Every graded submission across all topics, newest first, 8 per page. */
export default function PracticeHistory({ progress }: { progress: AppState["progress"] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const all: Row[] = Object.entries(progress)
    .flatMap(([topic, p]) => (p.attempts ?? []).map((a) => ({ ...a, topic })))
    .sort((a, b) => b.at - a.at);
  const rows = all.filter((r) => filter === "all" || (filter === "solved") === (r.verdict === "correct"));
  const pager = usePagination(rows, 8);

  if (all.length === 0) return null;

  const chip = (f: Filter, label: string) => (
    <button
      onClick={() => {
        setFilter(f);
        pager.setPage(1);
      }}
      className={`rounded-full border px-3 py-1 text-xs ${filter === f ? "border-amber-400 bg-amber-400/15 text-amber-200" : "border-zinc-700 text-zinc-400 hover:text-white"}`}
    >
      {label}
    </button>
  );

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Practice history</h2>
        <div className="flex gap-2">
          {chip("all", `All (${all.length})`)}
          {chip("solved", "Solved")}
          {chip("unsolved", "Not solved yet")}
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-zinc-500">Nothing here yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="py-2 pr-3 font-medium">When</th>
                <th className="py-2 pr-3 font-medium">Problem</th>
                <th className="py-2 pr-3 font-medium">Level</th>
                <th className="py-2 pr-3 font-medium">Result</th>
                <th className="py-2 pr-3 font-medium">Tests</th>
                <th className="py-2 font-medium">Hints</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((r) => (
                <tr key={`${r.topic}|${r.title}|${r.at}`} className="border-t border-zinc-800">
                  <td className="whitespace-nowrap py-2.5 pr-3 text-zinc-400">{new Date(r.at).toLocaleDateString()}</td>
                  <td className="py-2.5 pr-3">
                    <span className="block text-zinc-100">{r.title}</span>
                    <Link href={topicHref("practice", r.topic)} className="text-xs text-zinc-500 hover:text-amber-300">
                      {r.topic}
                    </Link>
                  </td>
                  <td className={`py-2.5 pr-3 ${DIFF[r.difficulty]}`}>{r.difficulty}</td>
                  <td className={`whitespace-nowrap py-2.5 pr-3 ${VERDICT[r.verdict].cls}`}>{VERDICT[r.verdict].label}</td>
                  <td className="py-2.5 pr-3 font-mono text-zinc-300">{r.total ? `${r.passed}/${r.total}` : "-"}</td>
                  <td className="py-2.5 text-zinc-300">{r.hints}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination {...pager} onChange={pager.setPage} label="submissions" />
    </section>
  );
}
