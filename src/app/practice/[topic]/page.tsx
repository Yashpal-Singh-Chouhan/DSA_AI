"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Chat from "../../components/Chat";
import Markdown from "../../components/Markdown";
import { ErrorBox, Loading } from "../../components/NavBar";
import Visualizer from "../../components/Visualizer";
import { api, problemToText } from "../../lib/api";
import { mastery, recommendedDifficulty } from "../../lib/coach";
import { runnableLanguage, runTests, testReport } from "../../lib/runner";
import { actions, decodeTopic, getProgress, getState, topicHref, useAppState, useHydrated } from "../../lib/store";
import type { Difficulty, Problem, TestOutcome } from "../../types";

const DIFFICULTIES: Difficulty[] = ["Easy", "Medium", "Hard"];
const diffColor: Record<Difficulty, string> = {
  Easy: "text-green-300 bg-green-500/10 border-green-500/30",
  Medium: "text-amber-300 bg-amber-500/10 border-amber-500/30",
  Hard: "text-red-300 bg-red-500/10 border-red-500/30",
};

export default function PracticePage() {
  return (
    <Suspense fallback={null}>
      <Practice />
    </Suspense>
  );
}

function Practice() {
  const topic = decodeTopic(useParams<{ topic: string }>().topic);
  const search = useSearchParams();
  const focusParam = search.get("focus") ?? undefined;
  const diffParam = search.get("difficulty");
  const hydrated = useHydrated();
  const state = useAppState();
  const { profile } = state;
  const practice = state.practice[topic] ?? { code: "", hintsShown: 0 };
  const { problem, review, visual } = practice;
  const progress = getProgress(state, topic);

  const suggested = recommendedDifficulty(progress, profile?.level);
  // Derived, not initialised once: the store only has real data after hydration.
  const [chosen, setDifficulty] = useState<Difficulty | null>(null);
  const difficulty = chosen ?? DIFFICULTIES.find((d) => d === diffParam) ?? suggested;
  const [busy, setBusy] = useState<"" | "problem" | "run" | "review" | "visual">("");
  const [runProgress, setRunProgress] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (hydrated)
      actions.setLast(topicHref("practice", topic), problem ? `Practice: ${problem.title} (${topic})` : `Practice: ${topic}`);
  }, [hydrated, topic, problem]);

  const runLang = runnableLanguage(problem?.language);
  const tests = problem?.tests ?? [];
  const canRun = !!(runLang && problem?.functionName && tests.length);
  // A drill from the dashboard (?focus=) takes effect when the next problem is generated.
  const pendingFocus = focusParam && focusParam !== practice.focus ? focusParam : undefined;

  async function run<T>(kind: typeof busy, fn: () => Promise<T>) {
    setBusy(kind);
    setError("");
    setNotice("");
    try {
      return await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy("");
    }
  }

  const newProblem = (focus = pendingFocus) =>
    run("problem", async () => {
      const seen = [...progress.problemsSolved, ...(problem ? [problem.title] : [])];
      const p = await api.problem(profile, topic, difficulty, seen, focus);
      actions.setPractice(topic, {
        problem: p,
        code: p.starterCode,
        hintsShown: 0,
        review: undefined,
        visual: undefined,
        testResults: undefined,
        focus: focus ?? practice.focus, // the dashboard drill is consumed once
        drill: focus,
      });
      actions.setChat(`practice:${topic}`, []);
    });

  async function execute(p: Problem, which: "examples" | "all"): Promise<TestOutcome[] | null> {
    if (!canRun || !runLang || !p.functionName) return null;
    const subset = which === "all" ? tests : tests.filter((t) => t.isExample);
    setRunProgress(0);
    const results = await runTests(runLang, practice.code, p.functionName, subset, setRunProgress);
    actions.setPractice(topic, { testResults: results });
    return results;
  }

  const runExamples = () => problem && run("run", async () => void (await execute(problem, "examples")));

  const submit = () =>
    problem &&
    run("review", async () => {
      let results: TestOutcome[] | null = null;
      try {
        results = await execute(problem, "all");
      } catch (e) {
        setNotice(`${e instanceof Error ? e.message : "Runner failed"} Madhav will review your code by reading it instead.`);
      }
      const passed = results?.filter((r) => r.status === "pass").length;
      const r = await api.review({
        profile,
        topic,
        problem: problemToText(problem),
        code: practice.code,
        language: problem.language,
        hintsUsed: practice.hintsShown,
        testsPassed: passed,
        testsTotal: results?.length,
        testReport: results ? testReport(results) : undefined,
      });
      actions.setPractice(topic, { review: r });
      actions.recordAttempt(topic, {
        title: problem.title,
        difficulty: problem.difficulty,
        verdict: r.verdict,
        score: r.score,
        hints: practice.hintsShown,
        passed,
        total: results?.length,
        at: Date.now(),
      });
      actions.addMistakes(topic, r.mistakePatterns ?? [], "review");
      // Adapt: the next problem's difficulty follows the updated performance.
      setDifficulty(recommendedDifficulty(getProgress(getState(), topic), profile?.level));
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
            Mastery {mastery(progress)}% · {progress.problemsSolved.length} solved · {progress.problemsAttempted} submissions ·{" "}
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
                title={d === suggested ? "Madhav suggests this level for you right now" : undefined}
                className={`px-3 py-2 text-sm ${difficulty === d ? "bg-zinc-700" : "hover:bg-zinc-800"}`}
              >
                {d}
                {d === suggested && <span className="ml-1 text-amber-300">★</span>}
              </button>
            ))}
          </div>
          <button
            onClick={() => newProblem()}
            disabled={!!busy}
            className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
          >
            {problem ? "New problem" : "Get a problem"}
          </button>
        </div>
      </div>

      {(pendingFocus || practice.drill) && (
        <div className="mb-4 rounded-xl border border-purple-400/30 bg-purple-400/5 px-4 py-3 text-sm text-purple-200">
          🎯 <b>Weakness drill:</b> {pendingFocus ?? practice.drill}
          {pendingFocus && problem && (
            <button onClick={() => newProblem(pendingFocus)} disabled={!!busy} className="ml-3 underline hover:text-white">
              Get a drill problem
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="mb-4">
          <ErrorBox message={error} />
        </div>
      )}
      {notice && <p className="mb-4 rounded-lg bg-zinc-900 px-4 py-2 text-sm text-zinc-400">{notice}</p>}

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
                {problem.verified && (
                  <span
                    title="Example outputs were computed by running a reference solution, not guessed"
                    className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs text-sky-300"
                  >
                    ✓ Verified tests
                  </span>
                )}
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
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-900 px-4 py-3">
                <span className="text-xs text-zinc-500">
                  {canRun
                    ? `Runs in your browser · ${tests.filter((t) => t.isExample).length} examples + ${tests.filter((t) => !t.isExample).length} hidden tests`
                    : runLang
                      ? "Tests unavailable for this problem. Madhav will review by reading your code."
                      : `${problem.language} is reviewed by Madhav. Live test runs support Python and JavaScript.`}
                </span>
                <div className="flex gap-2">
                  {canRun && (
                    <button
                      onClick={runExamples}
                      disabled={!!busy || !practice.code.trim()}
                      className="rounded-lg border border-zinc-600 px-4 py-2 text-sm font-semibold hover:bg-zinc-800 disabled:opacity-50"
                    >
                      {busy === "run" ? `Running… ${runProgress}` : "▶ Run examples"}
                    </button>
                  )}
                  <button
                    onClick={submit}
                    disabled={!!busy || !practice.code.trim()}
                    className="rounded-lg bg-green-500 px-5 py-2 font-semibold text-black disabled:opacity-50"
                  >
                    {busy === "review" ? (runProgress < tests.length && canRun ? `Testing… ${runProgress}/${tests.length}` : "Madhav is reviewing…") : "Submit"}
                  </button>
                </div>
              </div>
            </section>

            {practice.testResults && practice.testResults.length > 0 && <TestResults results={practice.testResults} />}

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
                {review.mistakePatterns && review.mistakePatterns.length > 0 && (
                  <p className="mb-4 text-sm text-purple-200">
                    🧠 Saved to your mistake journal: {review.mistakePatterns.join(" · ")}
                  </p>
                )}
                <div className="mb-4 flex flex-wrap gap-2 font-mono text-sm">
                  <span className="rounded-full bg-zinc-800 px-3 py-1">Time: {review.timeComplexity}</span>
                  <span className="rounded-full bg-zinc-800 px-3 py-1">Space: {review.spaceComplexity}</span>
                </div>
                <p className="rounded-lg bg-zinc-900 p-3 text-sm">
                  <b className="text-amber-300">Next step:</b> {review.nextStep}
                </p>
                {review.verdict === "correct" && (
                  <button onClick={() => newProblem()} className="mt-4 rounded-lg bg-white px-4 py-2 font-semibold text-black">
                    Next problem ({difficulty}) →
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
              context={`Problem:\n${problemToText(problem)}\n\nStudent's current code (${problem.language}):\n${practice.code}\n\nHints already revealed: ${practice.hintsShown}${practice.testResults ? `\n\nLatest test run:\n${testReport(practice.testResults)}` : ""}`}
              suggestions={["I'm stuck, give me a nudge", "Is my approach right?", "What edge cases should I test?", "Dry run my code on example 1"]}
            />
          </aside>
        </div>
      )}
    </main>
  );
}

const STATUS: Record<TestOutcome["status"], { icon: string; cls: string; label: string }> = {
  pass: { icon: "✓", cls: "text-green-300", label: "Passed" },
  fail: { icon: "✗", cls: "text-red-300", label: "Wrong answer" },
  error: { icon: "!", cls: "text-red-300", label: "Runtime error" },
  timeout: { icon: "⏱", cls: "text-amber-300", label: "Time limit" },
  skipped: { icon: "·", cls: "text-zinc-500", label: "Not run" },
};

function TestResults({ results }: { results: TestOutcome[] }) {
  const passed = results.filter((r) => r.status === "pass").length;
  const all = passed === results.length;
  let hidden = 0;
  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-semibold">Test results</h3>
        <span className={`font-mono text-sm ${all ? "text-green-300" : "text-red-300"}`}>
          {passed}/{results.length} passed
        </span>
      </div>
      <ul className="space-y-2">
        {results.map((r, i) => {
          const st = STATUS[r.status];
          const name = r.isExample ? `Example ${i + 1}` : `Hidden test ${++hidden}`;
          const open = r.status !== "pass" && r.status !== "skipped";
          return (
            <li key={i} className="rounded-lg bg-zinc-950 p-3 font-mono text-xs">
              <p className={st.cls}>
                {st.icon} {name}: {st.label}
              </p>
              {(open || r.isExample) && (
                <div className="mt-2 space-y-0.5 text-zinc-300">
                  <p>
                    <span className="text-zinc-500">input    </span>
                    {r.args}
                  </p>
                  <p>
                    <span className="text-zinc-500">expected </span>
                    {r.expected}
                  </p>
                  {r.actual !== undefined && (
                    <p>
                      <span className="text-zinc-500">got      </span>
                      <span className={r.status === "pass" ? "" : "text-red-300"}>{r.actual}</span>
                    </p>
                  )}
                  {r.error && <p className="whitespace-pre-wrap text-red-300">{r.error}</p>}
                  {r.stdout && <p className="whitespace-pre-wrap text-zinc-500">stdout: {r.stdout}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
