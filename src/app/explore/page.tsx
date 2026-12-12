"use client";

import { useState } from "react";
import Chat from "../components/Chat";
import Markdown from "../components/Markdown";
import { ErrorBox, Loading } from "../components/NavBar";
import Visualizer from "../components/Visualizer";
import { api } from "../lib/api";
import { actions, useAppState, useHydrated } from "../lib/store";

export default function ExplorePage() {
  const hydrated = useHydrated();
  const state = useAppState();
  const { explore, profile } = state;
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const problem = text ?? explore.problem;

  async function visualize() {
    if (!problem.trim()) return;
    setLoading(true);
    setError("");
    try {
      const visual = await api.visualize(profile, "Problem solving", problem);
      actions.setExplore({ problem, visual });
      actions.setChat("explore", []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  if (!hydrated) return null;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-3xl font-bold">Visualize any problem</h1>
        <p className="text-zinc-400">
          Paste any DSA problem, from LeetCode, an interview or your textbook. Madhav will show you how to think about it, with
          an animated dry run.
        </p>
      </div>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
        <textarea
          value={problem}
          onChange={(e) => setText(e.target.value)}
          placeholder={"e.g. Given an array of integers and a target k, find the length of the longest subarray whose sum is at most k.\nExample: nums = [3,1,2,1], k = 4 -> 3"}
          className="block min-h-36 w-full resize-y rounded-lg bg-zinc-950 p-4 text-sm leading-6 outline-none focus:ring-1 focus:ring-amber-400"
        />
        <div className="mt-3 flex justify-end">
          <button
            onClick={visualize}
            disabled={loading || !problem.trim()}
            className="rounded-lg bg-amber-400 px-5 py-2.5 font-semibold text-black disabled:opacity-50"
          >
            🎬 Explain visually
          </button>
        </div>
      </section>

      {error && <ErrorBox message={error} onRetry={visualize} />}

      {loading ? (
        <Loading title="Madhav is drawing it out…" subtitle="Building a step-by-step dry run" />
      ) : (
        explore.visual && (
          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            <div className="min-w-0 space-y-6">
              <Visualizer key={explore.problem} viz={explore.visual.visualization} />
              <article className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                <h2 className="mb-2 text-lg font-semibold">How to think about it</h2>
                <Markdown>{explore.visual.intuition}</Markdown>
              </article>
            </div>
            <aside className="lg:sticky lg:top-20 lg:h-[calc(100vh-6rem)]">
              <Chat
                chatKey="explore"
                mode="practice"
                topic="Problem solving"
                context={`Problem:\n${explore.problem}\n\nIntuition shown:\n${explore.visual.intuition}`}
                suggestions={["Why does this approach work?", "What's the brute force?", "Show me the code", "Which pattern is this?"]}
              />
            </aside>
          </div>
        )
      )}
    </main>
  );
}
