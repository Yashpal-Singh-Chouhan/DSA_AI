"use client";

import { useState } from "react";
import type { QuizQuestion } from "../types";

export default function Quiz({
  questions,
  onSubmit,
}: {
  questions: QuizQuestion[];
  /** wrong: the questions answered incorrectly, for Madhav's mistake journal. */
  onSubmit: (score: number, total: number, wrong: QuizQuestion[]) => void;
}) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const score = questions.filter((q, i) => answers[i] === q.answerIndex).length;
  const allAnswered = questions.every((_, i) => answers[i] !== undefined);

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
      <h2 className="mb-1 text-2xl font-bold">Check your understanding</h2>
      <p className="mb-6 text-sm text-zinc-400">Answer all questions, then submit to see explanations.</p>

      <div className="space-y-6">
        {questions.map((q, qi) => (
          <div key={qi}>
            <p className="mb-3 font-medium">
              {qi + 1}. {q.question}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {q.options.map((opt, oi) => {
                const chosen = answers[qi] === oi;
                const correct = q.answerIndex === oi;
                let cls = chosen ? "border-amber-400 bg-amber-400/10" : "border-zinc-700 hover:bg-zinc-800";
                if (submitted) {
                  cls = correct
                    ? "border-green-500 bg-green-500/10"
                    : chosen
                      ? "border-red-500 bg-red-500/10"
                      : "border-zinc-800 opacity-60";
                }
                return (
                  <button
                    key={oi}
                    disabled={submitted}
                    onClick={() => setAnswers({ ...answers, [qi]: oi })}
                    className={`rounded-lg border px-4 py-2.5 text-left text-sm transition ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {submitted && (
              <p className="mt-2 rounded-lg bg-zinc-800/60 p-3 text-sm text-zinc-300">
                {answers[qi] === q.answerIndex ? "✅ " : "💡 "}
                {q.explanation}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-center gap-4">
        {!submitted ? (
          <button
            disabled={!allAnswered}
            onClick={() => {
              setSubmitted(true);
              onSubmit(score, questions.length, questions.filter((q, i) => answers[i] !== q.answerIndex));
            }}
            className="rounded-lg bg-white px-5 py-2.5 font-semibold text-black disabled:opacity-40"
          >
            Submit quiz
          </button>
        ) : (
          <>
            <p className="text-lg font-semibold">
              Score: {score} / {questions.length}
            </p>
            <button
              onClick={() => {
                setAnswers({});
                setSubmitted(false);
              }}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm hover:bg-zinc-800"
            >
              Try again
            </button>
          </>
        )}
      </div>
    </section>
  );
}
