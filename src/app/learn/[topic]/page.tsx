"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Chat from "../../components/Chat";
import Markdown from "../../components/Markdown";
import { ErrorBox, Loading } from "../../components/NavBar";
import Quiz from "../../components/Quiz";
import Visualizer from "../../components/Visualizer";
import { api } from "../../lib/api";
import { mastery } from "../../lib/coach";
import { actions, decodeTopic, getProgress, topicHref, useAppState, useHydrated } from "../../lib/store";

export default function LearnPage() {
  const topic = decodeTopic(useParams<{ topic: string }>().topic);
  const hydrated = useHydrated();
  const state = useAppState();
  const { profile } = state;
  const lesson = state.lessons[topic];
  const progress = getProgress(state, topic);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  // Fetch the lesson if it isn't cached yet. Loading state is derived, not stored.
  const needsLesson = hydrated && !lesson && !error;
  useEffect(() => {
    if (!needsLesson) return;
    let cancelled = false;
    api
      .lesson(profile, topic)
      .then((l) => {
        if (cancelled) return;
        actions.cacheLesson(topic, l);
        actions.updateProgress(topic, {});
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Failed to load lesson"));
    return () => {
      cancelled = true;
    };
  }, [needsLesson, profile, topic, attempt]);

  // Remember where the learner is, for "pick up where you left off".
  useEffect(() => {
    if (hydrated) actions.setLast(topicHref("learn", topic), `Lesson: ${topic}`);
  }, [hydrated, topic]);

  const roadmap = profile?.roadmap ?? [];
  const idx = roadmap.findIndex((r) => r.topic === topic);
  const nextTopic = idx >= 0 ? roadmap[idx + 1]?.topic : undefined;

  if (!hydrated) return null;

  return (
    <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/dashboard" className="text-sm text-zinc-500 hover:text-white">
            ← Dashboard
          </Link>
          <h1 className="text-3xl font-bold">{lesson?.title ?? topic}</h1>
          {idx >= 0 && (
            <p className="text-sm text-zinc-400">
              Roadmap step {idx + 1} of {roadmap.length}
            </p>
          )}
        </div>
        {lesson && (
          <div className="flex gap-2">
            <button
              onClick={() => {
                actions.cacheLesson(topic, null);
                setAttempt((a) => a + 1);
              }}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm hover:bg-zinc-800"
            >
              ↻ Explain differently
            </button>
            <Link href={topicHref("practice", topic)} className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black">
              Practice →
            </Link>
          </div>
        )}
      </div>

      {error ? (
        <ErrorBox
          message={error}
          onRetry={() => {
            setError("");
            setAttempt((a) => a + 1);
          }}
        />
      ) : !lesson ? (
        <Loading
          title={`Madhav is preparing your ${topic} lesson…`}
          subtitle={`Personalising for a ${profile?.learnerType ?? "new learner"}${profile ? ` in ${profile.language}` : ""}. This takes 20-40 seconds.`}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="min-w-0 space-y-6">
            <section className="rounded-2xl border border-amber-400/30 bg-amber-400/5 p-5">
              <p className="mb-1 text-xs uppercase tracking-wider text-amber-300">Think of it like this</p>
              <p className="text-lg leading-8 text-zinc-100">{lesson.analogy}</p>
            </section>

            <Visualizer key={lesson.title + lesson.visualization.title} viz={lesson.visualization} />

            <article className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <Markdown>{lesson.content}</Markdown>
            </article>

            {lesson.complexity.length > 0 && (
              <section className="overflow-hidden rounded-2xl border border-zinc-800">
                <table className="w-full text-left text-sm">
                  <thead className="bg-zinc-900 text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">Operation</th>
                      <th className="px-4 py-3">Time</th>
                      <th className="px-4 py-3">Space</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lesson.complexity.map((c) => (
                      <tr key={c.operation} className="border-t border-zinc-800">
                        <td className="px-4 py-3">{c.operation}</td>
                        <td className="px-4 py-3 font-mono text-amber-300">{c.time}</td>
                        <td className="px-4 py-3 font-mono text-sky-300">{c.space}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            <section className="rounded-2xl border border-green-500/30 bg-green-500/5 p-5">
              <h2 className="mb-3 text-lg font-semibold text-green-300">Key takeaways</h2>
              <ul className="list-disc space-y-1 pl-5 text-zinc-200">
                {lesson.keyTakeaways.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </section>

            {lesson.quiz.length > 0 && (
              <Quiz
                key={lesson.title}
                questions={lesson.quiz}
                onSubmit={(score, total, wrong) => {
                  actions.updateProgress(topic, { quizScore: score, quizTotal: total, lessonDone: true });
                  actions.addMistakes(
                    topic,
                    wrong.map((q) => `Quiz misconception: ${q.question.length > 110 ? q.question.slice(0, 107) + "…" : q.question}`),
                    "quiz"
                  );
                  actions.logActivity();
                }}
              />
            )}

            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <h2 className="mb-3 text-lg font-semibold">Your exercise</h2>
              <Markdown>{lesson.exercise}</Markdown>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 p-5">
              {progress.lessonDone ? (
                <p className="text-green-400">
                  ✓ Lesson completed{progress.quizTotal ? ` · Quiz ${progress.quizScore}/${progress.quizTotal}` : ""} · Mastery{" "}
                  {mastery(progress)}%
                </p>
              ) : (
                <button
                  onClick={() => {
                    actions.updateProgress(topic, { lessonDone: true });
                    actions.logActivity();
                  }}
                  className="rounded-lg border border-zinc-700 px-4 py-2 hover:bg-zinc-800"
                >
                  Mark as complete
                </button>
              )}
              <div className="flex gap-2">
                <Link href={topicHref("practice", topic)} className="rounded-lg bg-white px-4 py-2 font-semibold text-black">
                  Practice {topic} →
                </Link>
                {nextTopic && (
                  <Link href={topicHref("learn", nextTopic)} className="rounded-lg border border-zinc-700 px-4 py-2 hover:bg-zinc-800">
                    Next: {nextTopic}
                  </Link>
                )}
              </div>
            </div>
          </div>

          <aside className="lg:sticky lg:top-20 lg:h-[calc(100vh-6rem)]">
            <Chat
              chatKey={`learn:${topic}`}
              topic={topic}
              mode="learn"
              context={`Lesson: ${lesson.title}\nAnalogy: ${lesson.analogy}\n\n${lesson.content}`}
              suggestions={[
                "Explain it with a different analogy",
                "Give me another dry run",
                "When should I use this in interviews?",
                "What are the common mistakes?",
              ]}
            />
          </aside>
        </div>
      )}
    </main>
  );
}
