"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { actions, getProgress, topicHref, useAppState, useHydrated } from "../lib/store";

export default function Dashboard() {
  const router = useRouter();
  const hydrated = useHydrated();
  const state = useAppState();
  const { profile } = state;
  const [custom, setCustom] = useState("");
  const [showProfile, setShowProfile] = useState(false);

  if (!hydrated) return null;

  if (!profile) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-3xl font-bold">Let Madhav get to know you first</h1>
        <p className="text-zinc-400">Take the 2-minute assessment to get your personalised roadmap.</p>
        <Link href="/" className="rounded-xl bg-white px-6 py-3 font-semibold text-black">
          Start assessment
        </Link>
      </main>
    );
  }

  const roadmap = profile.roadmap;
  const progress = roadmap.map((r) => getProgress(state, r.topic));
  const done = progress.filter((p) => p.lessonDone).length;
  const allProgress = Object.values(state.progress);
  const solved = allProgress.reduce((n, p) => n + (p.problemsSolved?.length ?? 0), 0);
  const quizzes = allProgress.filter((p) => p.quizTotal);
  const quizAvg = quizzes.length
    ? Math.round((quizzes.reduce((n, p) => n + (p.quizScore ?? 0) / (p.quizTotal ?? 1), 0) / quizzes.length) * 100)
    : null;
  const nextIndex = progress.findIndex((p) => !p.lessonDone);
  const next = nextIndex >= 0 ? roadmap[nextIndex] : null;
  const extraTopics = Object.keys(state.progress).filter((t) => !roadmap.some((r) => r.topic === t));

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 p-6">
      <section className="rounded-2xl border border-zinc-800 bg-[radial-gradient(ellipse_at_top_left,rgba(251,191,36,0.12),transparent_60%)] p-6">
        <p className="mb-1 text-sm uppercase tracking-wider text-amber-300">{profile.learnerType}</p>
        <h1 className="mb-3 text-3xl font-bold">Welcome back! Ready for today&apos;s session?</h1>
        {profile.summary && <p className="max-w-3xl leading-7 text-zinc-300">{profile.summary}</p>}

        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          <Stat label="Topics completed" value={`${done} / ${roadmap.length}`} />
          <Stat label="Problems solved" value={String(solved)} />
          <Stat label="Avg quiz score" value={quizAvg === null ? "-" : `${quizAvg}%`} />
          <Stat label="Level · Language" value={`${profile.level} · ${profile.language}`} />
        </div>

        <div className="mt-5 h-2 w-full rounded-full bg-zinc-800">
          <div
            className="h-2 rounded-full bg-amber-400 transition-all"
            style={{ width: `${roadmap.length ? (done / roadmap.length) * 100 : 0}%` }}
          />
        </div>

        {next && (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={topicHref("learn", next.topic)}
              className="rounded-xl bg-amber-400 px-5 py-3 font-semibold text-black hover:bg-amber-300"
            >
              Continue: {next.topic} →
            </Link>
            <button onClick={() => setShowProfile(!showProfile)} className="text-sm text-zinc-400 hover:text-white">
              {showProfile ? "Hide" : "View"} my learning profile
            </button>
          </div>
        )}
      </section>

      {(showProfile || !next) && (
        <section className="grid gap-4 md:grid-cols-2">
          <Card title="Mentor style" color="text-sky-300" text={profile.mentorStyle} />
          <Card title="Goal" color="text-purple-300" text={profile.goal} />
          <Card title="Strength" color="text-green-300" text={profile.strength} />
          <Card title="Area to work on" color="text-red-300" text={profile.weakness} />
          {profile.teachingTips.length > 0 && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 md:col-span-2">
              <h3 className="mb-2 font-semibold text-amber-300">How Madhav will teach you</h3>
              <ul className="list-disc space-y-1 pl-5 text-zinc-300">
                {profile.teachingTips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section>
        <h2 className="mb-4 text-2xl font-bold">Your roadmap</h2>
        <ol className="space-y-3">
          {roadmap.map((item, i) => {
            const p = progress[i];
            const status = p.lessonDone ? "done" : i === nextIndex ? "next" : p.lastVisited ? "started" : "todo";
            return (
              <li
                key={item.topic}
                className={`flex flex-wrap items-center gap-4 rounded-xl border p-4 ${
                  status === "next" ? "border-amber-400/50 bg-amber-400/5" : "border-zinc-800 bg-zinc-900"
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    status === "done" ? "bg-green-500 text-black" : status === "next" ? "bg-amber-400 text-black" : "bg-zinc-800"
                  }`}
                >
                  {status === "done" ? "✓" : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{item.topic}</p>
                  {item.reason && <p className="text-sm text-zinc-400">{item.reason}</p>}
                  <p className="mt-1 text-xs text-zinc-500">
                    {p.quizTotal ? `Quiz ${p.quizScore}/${p.quizTotal} · ` : ""}
                    {p.problemsSolved.length} solved
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link href={topicHref("learn", item.topic)} className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black">
                    {p.lessonDone ? "Revise" : "Learn"}
                  </Link>
                  <Link href={topicHref("practice", item.topic)} className="rounded-lg border border-zinc-700 px-4 py-2 text-sm hover:bg-zinc-800">
                    Practice
                  </Link>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
        <h2 className="mb-1 text-xl font-bold">Learn any topic</h2>
        <p className="mb-4 text-sm text-zinc-400">Not on your roadmap? Madhav can teach any DSA topic, visually and personalised to you.</p>
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (custom.trim()) router.push(topicHref("learn", custom.trim()));
          }}
        >
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="e.g. Trie, Segment Tree, Dijkstra, Monotonic Stack"
            className="min-w-60 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2.5 outline-none focus:border-amber-400"
          />
          <button className="rounded-lg bg-amber-400 px-5 py-2.5 font-semibold text-black">Teach me</button>
        </form>
        {extraTopics.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {extraTopics.map((t) => (
              <Link key={t} href={topicHref("learn", t)} className="rounded-full border border-zinc-700 px-3 py-1 text-sm hover:bg-zinc-800">
                {getProgress(state, t).lessonDone ? "✓ " : ""}
                {t}
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="flex justify-end gap-4 text-sm">
        <Link href="/" className="text-zinc-500 hover:text-white">
          Retake assessment
        </Link>
        <button
          onClick={() => {
            if (confirm("Reset your profile and all progress?")) {
              actions.reset();
              router.push("/");
            }
          }}
          className="text-zinc-500 hover:text-red-400"
        >
          Reset everything
        </button>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4">
      <p className="text-xs uppercase tracking-wide text-zinc-500">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  );
}

function Card({ title, text, color }: { title: string; text: string; color: string }) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <h3 className={`mb-2 font-semibold ${color}`}>{title}</h3>
      <p className="leading-7 text-zinc-300">{text}</p>
    </div>
  );
}
