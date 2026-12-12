"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import Chat from "../../components/Chat";
import Markdown from "../../components/Markdown";
import { ErrorBox, Loading } from "../../components/NavBar";
import Visualizer from "../../components/Visualizer";
import { api, problemToText } from "../../lib/api";
import { actions, decodeTopic, getProgress, topicHref, useAppState, useHydrated } from "../../lib/store";
import type { Difficulty } from "../../types";

const DIFFICULTIES: Difficulty[] = ["Easy", "Medium", "Hard"];
const diffColor: Record<Difficulty, string> = {
  Easy: "text-green-300 bg-green-500/10 border-green-500/30",
  Medium: "text-amber-300 bg-amber-500/10 border-amber-500/30",
  Hard: "text-red-300 bg-red-500/10 border-red-500/30",
};

export default function PracticePage() {
  const topic = decodeTopic(useParams<{ topic: string }>().topic);
  const hydrated = useHydrated();
  const state = useAppState();
  const { profile } = state;
  const practice = state.practice[topic] ?? { code: "", hintsShown: 0 };
  const { problem, review, visual } = practice;
  const progress = getProgress(state, topic);

  const [difficulty, setDifficulty] = useState<Difficulty>(problem?.difficulty ?? "Easy");
  const [busy, setBusy] = useState<"" | "problem" | "review" | "visual">("");
  const [error, setError] = useState("");

  async function run<T>(kind: typeof busy, fn: () => Promise<T>) {
    setBusy(kind);
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy("");
    }
  }

  const newProblem = () =>
    run("problem", async () => {
      const seen = [...progress.problemsSolved, ...(problem ? [problem.title] : [])];
      const p = await api.problem(profile, topic, difficulty, seen);
      actions.setPractice(topic, { problem: p, code: p.starterCode, hintsShown: 0, review: undefined, visual: undefined });
      actions.setChat(`practice:${topic}`, []);
    });

  const submit = () =>
    problem &&
    run("review", async () => {
      const r = await api.review(profile, problemToText(problem), practice.code, problem.language);
      actions.setPractice(topic, { review: r });
      actions.updateProgress(topic, { problemsAttempted: progress.problemsAttempted + 1 });
      if (r.verdict === "correct") actions.markSolved(topic, problem.title);
    });

  const showVisual = () =>
    problem &&
    run("visual", async () => {
      const v = await api.visualize(profile, topic, problemToText(problem));
      actions.setPractice(topic, { visual: v });
    });

  if (!hydrated) return null;

  return (
    <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/dashboard" className="text-sm text-zinc-500 hover:text-white">
            ← Dashboard
          </Link>
          <h1 className="text-3xl font-bold">Practice: {topic}</h1>
          <p className="text-sm text-zinc-400">
            {progress.problemsSolved.length} solved · {progress.problemsAttempted} submissions ·{" "}
            <Link href={topicHref("learn", topic)} className="underline hover:text-white">
              revise the lesson
            </Link>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-zinc-700">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                onClick={() => setDifficulty(d)}
                className={`px-3 py-2 text-sm ${difficulty === d ? "bg-zinc-700" : "hover:bg-zinc-800"}`}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            onClick={newProblem}
            disabled={!!busy}
            className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
          >
            {problem ? "New problem" : "Get a problem"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBox message={error} />
        </div>
      )}

      {busy === "problem" ? (
        <Loading title="Madhav is crafting a problem for you…" subtitle={`${difficulty} · ${topic} · ${profile?.language ?? "Python"}`} />
      ) : !problem ? (
        <div className="rounded-2xl border border-dashed border-zinc-700 p-12 text-center text-zinc-400">
          Pick a difficulty and click <b className="text-white">Get a problem</b>. Every problem is original and written for you.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="min-w-0 space-y-6">
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-bold">{problem.title}</h2>
                <span className={`rounded-full border px-2.5 py-0.5 text-xs ${diffColor[problem.difficulty]}`}>{problem.difficulty}</span>
                <span className="rounded-full border border-zinc-700 px-2.5 py-0.5 text-xs text-zinc-400">{problem.pattern}</span>
                {progress.problemsSolved.includes(problem.title) && <span className="text-xs text-green-400">✓ Solved</span>}
              </div>
              <p className="mb-4 italic text-zinc-400">{problem.story}</p>
              <Markdown>{problem.statement}</Markdown>

              <div className="mt-4 space-y-3">
                {problem.examples.map((ex, i) => (
                  <div key={i} className="rounded-lg bg-zinc-950 p-4 font-mono text-sm">
                    <p>
                      <span className="text-zinc-500">Input: </span>
                      {ex.input}
                    </p>
                    <p>
                      <span className="text-zinc-500">Output: </span>
                      {ex.output}
                    </p>
                    {ex.explanation && <p className="mt-1 font-sans text-zinc-400">{ex.explanation}</p>}
                  </div>
                ))}
              </div>

              {problem.constraints.length > 0 && (
                <ul className="mt-4 list-disc pl-5 font-mono text-sm text-zinc-400">
                  {problem.constraints.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Hints ({practice.hintsShown}/{problem.hints.length})</h3>
                <div className="flex gap-2">
                  {practice.hintsShown < problem.hints.length && (
                    <button
                      onClick={() => actions.setPractice(topic, { hintsShown: practice.hintsShown + 1 })}
                      className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-800"
                    >
                      💡 Reveal hint {practice.hintsShown + 1}
                    </button>
                  )}
                  {!visual && (
                    <button
                      onClick={showVisual}
                      disabled={!!busy}
                      className="rounded-lg border border-amber-400/40 px-3 py-1.5 text-sm text-amber-300 hover:bg-amber-400/10 disabled:opacity-50"
                    >
                      {busy === "visual" ? "Visualising…" : "🎬 See the approach visually"}
                    </button>
                  )}
                </div>
              </div>
              {practice.hintsShown === 0 && <p className="text-sm text-zinc-500">Try for a while first. Hints get more specific each time.</p>}
              <ol className="space-y-2">
                {problem.hints.slice(0, practice.hintsShown).map((h, i) => (
                  <li key={i} className="rounded-lg bg-zinc-800/60 p-3 text-sm text-zinc-200">
                    <b className="text-amber-300">Hint {i + 1}:</b> {h}
                  </li>
                ))}
              </ol>
            </section>

            {visual && (
              <section className="space-y-4">
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                  <h3 className="mb-2 text-lg font-semibold">How to think about it</h3>
                  <Markdown>{visual.intuition}</Markdown>
                </div>
                <Visualizer key={problem.title} viz={visual.visualization} />
              </section>
            )}

            <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
              <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-4 py-2">
                <span className="text-sm text-zinc-400">{problem.language}</span>
                <button
                  onClick={() => actions.setPractice(topic, { code: problem.starterCode })}
                  className="text-xs text-zinc-500 hover:text-white"
                >
                  Reset code
                </button>
              </div>
              <textarea
                value={practice.code}
                onChange={(e) => actions.setPractice(topic, { code: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key !== "Tab") return;
                  e.preventDefault();
                  const el = e.currentTarget;
                  const { selectionStart: s, selectionEnd: end, value } = el;
                  const code = value.slice(0, s) + "    " + value.slice(end);
                  actions.setPractice(topic, { code });
                  requestAnimationFrame(() => el.setSelectionRange(s + 4, s + 4));
                }}
                spellCheck={false}
                className="block min-h-80 w-full resize-y bg-transparent p-4 font-mono text-sm leading-6 text-zinc-100 outline-none"
              />
              <div className="flex justify-end border-t border-zinc-800 bg-zinc-900 px-4 py-3">
                <button
                  onClick={submit}
                  disabled={!!busy || !practice.code.trim()}
                  className="rounded-lg bg-green-500 px-5 py-2 font-semibold text-black disabled:opacity-50"
                >
                  {busy === "review" ? "Madhav is reviewing…" : "Submit for review"}
                </button>
              </div>
            </section>

            {review && (
              <section
                className={`rounded-2xl border p-6 ${
                  review.verdict === "correct"
                    ? "border-green-500/40 bg-green-500/5"
                    : review.verdict === "partially_correct"
                      ? "border-amber-500/40 bg-amber-500/5"
                      : "border-red-500/40 bg-red-500/5"
                }`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-bold">
                    {review.verdict === "correct" ? "✅ Correct!" : review.verdict === "partially_correct" ? "🟡 Almost there" : "❌ Not yet"}
                  </h3>
                  <span className="text-2xl font-bold">{review.score}/100</span>
                </div>
                <p className="mb-4 text-zinc-200">{review.summary}</p>
                {review.issues.length > 0 && (
                  <ul className="mb-4 list-disc space-y-1 pl-5 text-sm text-zinc-300">
                    {review.issues.map((iss) => (
                      <li key={iss}>
                        <Markdown className="prose-sm">{iss}</Markdown>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mb-4 flex flex-wrap gap-2 font-mono text-sm">
                  <span className="rounded-full bg-zinc-800 px-3 py-1">Time: {review.timeComplexity}</span>
                  <span className="rounded-full bg-zinc-800 px-3 py-1">Space: {review.spaceComplexity}</span>
                </div>
                <p className="rounded-lg bg-zinc-900 p-3 text-sm">
                  <b className="text-amber-300">Next step:</b> {review.nextStep}
                </p>
                {review.verdict === "correct" && (
                  <button onClick={newProblem} className="mt-4 rounded-lg bg-white px-4 py-2 font-semibold text-black">
                    Next problem →
                  </button>
                )}
              </section>
            )}
          </div>

          <aside className="lg:sticky lg:top-20 lg:h-[calc(100vh-6rem)]">
            <Chat
              chatKey={`practice:${topic}`}
              topic={topic}
              mode="practice"
              context={`Problem:\n${problemToText(problem)}\n\nStudent's current code (${problem.language}):\n${practice.code}\n\nHints already revealed: ${practice.hintsShown}`}
              suggestions={["I'm stuck, give me a nudge", "Is my approach right?", "What edge cases should I test?", "Dry run my code on example 1"]}
            />
          </aside>
        </div>
      )}
    </main>
  );
}
