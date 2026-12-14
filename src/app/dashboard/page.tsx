"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Pagination, { usePagination } from "../components/Pagination";
import { api } from "../lib/api";
import { mastery, overdueDays, recommendedDifficulty, streak, todaysPlan, type PlanItem } from "../lib/coach";
import { useAuth } from "../lib/auth";
import type { Mistake } from "../types";
import { actions, getProgress, isPaused, pausedSince, today, topicHref, useAppState, useHydrated } from "../lib/store";

export default function Dashboard() {
  const router = useRouter();
  const hydrated = useHydrated();
  const state = useAppState();
  const { profile } = state;
  const [custom, setCustom] = useState("");
  const [showProfile, setShowProfile] = useState(false);
  const [noteFailed, setNoteFailed] = useState(false);

  const plan = useMemo(() => todaysPlan(state), [state]);
  const planText = plan.map((p) => `${p.label}: ${p.why}`).join("\n");
  const note = state.coach?.day === today() ? state.coach.note : undefined;

  // Madhav writes one personal note per day, from the plan and the learner's memory.
  const { session } = useAuth();
  const paused = isPaused(state);
  const needsNote = hydrated && !!profile && !note && !noteFailed && !paused;
  useEffect(() => {
    if (!needsNote) return;
    let cancelled = false;
    api
      .coach(profile, planText ? planText.split("\n") : [])
      .then((n) => !cancelled && actions.setCoachNote(n))
      .catch(() => !cancelled && setNoteFailed(true));
    return () => {
      cancelled = true;
    };
  }, [needsNote, profile, planText]);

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
  const days = streak(state.activityDays, state.pauses);
  const firstName = session?.user.name.split(" ")[0];
  const mastered = Object.keys(state.progress).filter((t) => mastery(getProgress(state, t)) >= 70).length;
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
        <h1 className="mb-3 text-3xl font-bold">
          {paused
            ? `Welcome back${firstName ? `, ${firstName}` : ""}. Your journey is paused.`
            : days > 1
              ? `🔥 ${days}-day streak${firstName ? `, ${firstName}` : ""}. Let's keep it going!`
              : `Welcome back${firstName ? `, ${firstName}` : ""}! Ready for today's session?`}
        </h1>
        {paused ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-sky-400/30 bg-sky-400/10 p-4">
            <p className="flex-1 text-sky-100">
              ⏸ Paused since {new Date(pausedSince(state)!).toLocaleDateString()}. Your streak and revision schedule are
              frozen, so nothing has piled up. Resume whenever you&apos;re ready.
            </p>
            <button
              onClick={() => actions.resume()}
              className="rounded-lg bg-green-500 px-4 py-2 text-sm font-semibold text-black"
            >
              ▶ Resume journey
            </button>
          </div>
        ) : (
          <CoachNoteView
            note={note}
            loading={needsNote}
            fallback={profile.summary}
            onRetry={noteFailed ? () => setNoteFailed(false) : undefined}
          />
        )}

        {!paused && state.last && (
          <Link
            href={state.last.href}
            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-700 bg-zinc-950/60 p-4 transition hover:border-amber-400/60"
          >
            <span>
              <span className="block text-xs uppercase tracking-wide text-zinc-500">Pick up where you left off · {ago(state.last.at)}</span>
              <span className="font-semibold">{state.last.label}</span>
            </span>
            <span className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-black">Continue →</span>
          </Link>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-5">
          <Stat label="Streak" value={days ? `🔥 ${days} day${days > 1 ? "s" : ""}` : "Start today"} />
          <Stat label="Lessons done" value={`${done} / ${roadmap.length}`} />
          <Stat label="Topics mastered" value={String(mastered)} />
          <Stat label="Problems solved" value={String(solved)} />
          <Stat label="Avg quiz score" value={quizAvg === null ? "-" : `${quizAvg}%`} />
        </div>

        <div className="mt-5 h-2 w-full rounded-full bg-zinc-800">
          <div
            className="h-2 rounded-full bg-amber-400 transition-all"
            style={{ width: `${roadmap.length ? (done / roadmap.length) * 100 : 0}%` }}
          />
        </div>

        <button onClick={() => setShowProfile(!showProfile)} className="mt-5 text-sm text-zinc-400 hover:text-white">
          {showProfile ? "Hide" : "View"} my learning profile · {profile.level} · {profile.language}
        </button>
      </section>

      {plan.length > 0 && (
        <section>
          <h2 className="mb-1 text-2xl font-bold">Today&apos;s plan</h2>
          <p className="mb-4 text-sm text-zinc-400">Built from your progress: revision that&apos;s due, your weak spots, then new ground.</p>
          <div className="grid gap-3 md:grid-cols-2">
            {plan.map((item, i) => (
              <PlanCard key={item.kind + item.topic} item={item} primary={i === 0} />
            ))}
          </div>
        </section>
      )}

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
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {item.topic}
                    {!paused && overdueDays(p, undefined, state.pauses) > 0 && (
                      <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-xs font-normal text-sky-300">Revision due</span>
                    )}
                  </p>
                  {item.reason && <p className="text-sm text-zinc-400">{item.reason}</p>}
                  <MasteryBar value={mastery(p)} />
                  <p className="mt-1 text-xs text-zinc-500">
                    {p.quizTotal ? `Quiz ${p.quizScore}/${p.quizTotal} · ` : ""}
                    {p.problemsSolved.length} solved
                    {p.lessonDone ? ` · next: ${recommendedDifficulty(p, profile.level)}` : ""}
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

      {state.mistakes.length > 0 && <MistakeJournal mistakes={state.mistakes} />}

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
                {t} · {mastery(getProgress(state, t))}%
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 p-5 text-sm">
        <p className="text-zinc-400">
          {session
            ? "Your journey is saved to your account. Pause, retake the assessment or start over anytime."
            : "Learning as a guest: progress is saved in this browser only."}
        </p>
        <div className="flex gap-2">
          {!paused && (
            <button onClick={() => actions.pause()} className="rounded-lg border border-zinc-700 px-4 py-2 hover:bg-zinc-800">
              ⏸ Pause journey
            </button>
          )}
          <Link href="/account" className="rounded-lg border border-zinc-700 px-4 py-2 hover:bg-zinc-800">
            Manage my journey
          </Link>
          {!session && (
            <Link href="/signup" className="rounded-lg bg-amber-400 px-4 py-2 font-semibold text-black">
              Save progress: sign up
            </Link>
          )}
        </div>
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

const KIND: Record<PlanItem["kind"], { tag: string; cls: string }> = {
  revise: { tag: "Revise", cls: "bg-sky-500/15 text-sky-300" },
  drill: { tag: "Weakness drill", cls: "bg-purple-500/15 text-purple-300" },
  practice: { tag: "Practice", cls: "bg-green-500/15 text-green-300" },
  learn: { tag: "New lesson", cls: "bg-amber-400/15 text-amber-300" },
};

function PlanCard({ item, primary }: { item: PlanItem; primary: boolean }) {
  const k = KIND[item.kind];
  return (
    <Link
      href={item.href}
      className={`group flex flex-col gap-2 rounded-xl border p-4 transition hover:-translate-y-0.5 ${
        primary ? "border-amber-400/50 bg-amber-400/5" : "border-zinc-800 bg-zinc-900 hover:border-zinc-600"
      }`}
    >
      <span className={`w-fit rounded-full px-2 py-0.5 text-xs ${k.cls}`}>{k.tag}</span>
      <span className="font-semibold">{item.label}</span>
      <span className="text-sm text-zinc-400">{item.why}</span>
      <span className="mt-auto text-sm text-amber-300 group-hover:underline">Start →</span>
    </Link>
  );
}

function CoachNoteView({
  note,
  loading,
  fallback,
  onRetry,
}: {
  note?: { message: string; focus: string[]; patternInsight: string };
  loading: boolean;
  fallback: string;
  onRetry?: () => void;
}) {
  if (note) {
    return (
      <div className="max-w-3xl space-y-3">
        <p className="leading-7 text-zinc-200">{note.message}</p>
        {note.focus.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {note.focus.map((f) => (
              <li key={f} className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-sm text-amber-100">
                {f}
              </li>
            ))}
          </ul>
        )}
        {note.patternInsight && (
          <p className="rounded-lg bg-purple-400/10 px-3 py-2 text-sm text-purple-200">🧠 {note.patternInsight}</p>
        )}
      </div>
    );
  }
  if (loading) {
    return (
      <div className="max-w-3xl space-y-2">
        <div className="h-4 w-full animate-pulse rounded bg-zinc-800" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-zinc-800" />
      </div>
    );
  }
  return (
    <p className="max-w-3xl leading-7 text-zinc-300">
      {fallback}
      {onRetry && (
        <button onClick={onRetry} className="ml-2 text-sm text-zinc-500 underline hover:text-white">
          Get today&apos;s note from Madhav
        </button>
      )}
    </p>
  );
}

function MasteryBar({ value }: { value: number }) {
  const color = value >= 70 ? "bg-green-400" : value >= 40 ? "bg-amber-400" : "bg-zinc-500";
  return (
    <div className="mt-2 flex max-w-xs items-center gap-2" title="Mastery: lesson 15%, quiz 25%, solved problems 60%">
      <div className="h-1.5 flex-1 rounded-full bg-zinc-800">
        <div className={`h-1.5 rounded-full ${color} transition-all`} style={{ width: `${value}%` }} />
      </div>
      <span className="w-9 text-right text-xs text-zinc-400">{value}%</span>
    </div>
  );
}

function ago(at: number): string {
  const d = Math.floor((Date.now() - at) / 86_400_000);
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
}

function MistakeJournal({ mistakes }: { mistakes: Mistake[] }) {
  const [topic, setTopic] = useState("all");
  const topics = [...new Set(mistakes.map((m) => m.topic))].sort();
  // Recurring mistakes first, then newest.
  const list = mistakes
    .filter((m) => topic === "all" || m.topic === topic)
    .sort((a, b) => (b.count ?? 1) - (a.count ?? 1) || b.at - a.at);
  const pager = usePagination(list, 5);

  return (
    <section className="rounded-2xl border border-purple-400/20 bg-purple-400/5 p-6">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">🧠 Mistake journal</h2>
        {topics.length > 1 && (
          <select
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value);
              pager.setPage(1);
            }}
            aria-label="Filter mistakes by topic"
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm"
          >
            <option value="all">All topics ({mistakes.length})</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t} ({mistakes.filter((m) => m.topic === t).length})
              </option>
            ))}
          </select>
        )}
      </div>
      <p className="mb-4 text-sm text-zinc-400">
        Madhav remembers these and brings them up in lessons, reviews and problems until they stop happening.
      </p>
      <ul className="space-y-2">
        {pager.pageItems.map((m) => (
          <li key={`${m.topic}|${m.text}|${m.at}`} className="flex flex-wrap items-center gap-3 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm">
            <span className="rounded-full border border-zinc-700 px-2 py-0.5 text-xs text-zinc-400">{m.topic}</span>
            <span className="min-w-0 flex-1 text-zinc-200">
              {m.text}
              {(m.count ?? 1) > 1 && (
                <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">×{m.count} recurring</span>
              )}
            </span>
            <span className="text-xs text-zinc-500">{ago(m.at)}</span>
            <Link
              href={`${topicHref("practice", m.topic)}?focus=${encodeURIComponent(m.text)}`}
              className="rounded-lg border border-purple-400/40 px-3 py-1 text-xs text-purple-200 hover:bg-purple-400/10"
            >
              Drill this
            </Link>
          </li>
        ))}
      </ul>
      <Pagination {...pager} onChange={pager.setPage} label="mistakes" />
    </section>
  );
}
