"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AccountButton } from "./components/AccountSync";
import QuestionCard from "./components/QuestionCard";
import { Loading } from "./components/NavBar";
import { assessmentQuestions } from "./data/assessmentQuestions";
import { api } from "./lib/api";
import { generateProfile } from "./lib/generateProfile";
import { useAuth } from "./lib/auth";
import { actions, normalizeProfile, useAppState, useHydrated } from "./lib/store";

export default function Home() {
  // The landing page is prerendered as-is; ?start=1 (retake / start over) opens the assessment.
  return (
    <Suspense fallback={<Landing start={false} />}>
      <HomeWithParams />
    </Suspense>
  );
}

function HomeWithParams() {
  return <Landing start={useSearchParams().get("start") === "1"} />;
}

function Landing({ start }: { start: boolean }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { profile } = useAppState();
  const { session } = useAuth();

  const [stage, setStage] = useState<"landing" | "quiz" | "loading">(start ? "quiz" : "landing");
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedOption, setSelectedOption] = useState("");
  const [answers, setAnswers] = useState<Record<number, string>>({});

  const question = assessmentQuestions[currentQuestion];
  const isLast = currentQuestion === assessmentQuestions.length - 1;

  const handleNext = async () => {
    if (!selectedOption) return;
    const updated = { ...answers, [question.id]: selectedOption };
    setAnswers(updated);

    if (!isLast) {
      setCurrentQuestion(currentQuestion + 1);
      setSelectedOption(updated[assessmentQuestions[currentQuestion + 1].id] ?? "");
      return;
    }

    setStage("loading");
    // Send the full question text so the AI knows what each answer means.
    const payload = Object.fromEntries(assessmentQuestions.map((q) => [q.question, updated[q.id]]));
    let result;
    try {
      result = await api.profile(payload);
    } catch (error) {
      console.error(error);
      result = generateProfile(updated);
    }
    actions.setProfile(normalizeProfile(result));
    router.push("/dashboard");
  };

  const handleBack = () => {
    if (currentQuestion === 0) return setStage("landing");
    const prev = currentQuestion - 1;
    setCurrentQuestion(prev);
    setSelectedOption(answers[assessmentQuestions[prev].id] ?? "");
  };

  if (stage === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <Loading title="Madhav is analysing how you learn…" subtitle="Building your personalised roadmap" />
      </main>
    );
  }

  if (stage === "landing") {
    return (
      <main className="relative flex min-h-screen flex-col items-center justify-center bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.12),transparent_60%)] p-6">
        <div className="absolute right-4 top-4">
          <AccountButton />
        </div>
        {hydrated && session && (
          <p className="mb-3 text-lg text-zinc-300">Welcome back, {session.user.name} 👋</p>
        )}
        <span className="mb-6 rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-1 text-sm text-amber-300">
          Your personal DSA mentor
        </span>
        <h1 className="mb-6 text-center text-5xl font-bold sm:text-7xl">DSA AI Coach</h1>
        <p className="mb-10 max-w-2xl text-center text-xl text-zinc-400">
          Madhav first learns <em>how you learn</em>, then teaches every topic and every problem visually, in your
          language and at your pace.
        </p>

        <div className="mb-10 grid max-w-3xl gap-3 sm:grid-cols-2">
          {[
            ["🧭", "Personalised roadmap", "Built from your goals, level and learning style"],
            ["🎬", "Animated dry runs", "Watch arrays, trees and graphs change step by step"],
            ["💬", "Ask Madhav anything", "A mentor who knows your profile and your lesson"],
            ["🧑‍💻", "Practice with code review", "Hints instead of spoilers, honest feedback on your code"],
          ].map(([icon, title, text]) => (
            <div key={title} className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <p className="font-semibold">
                {icon} {title}
              </p>
              <p className="text-sm text-zinc-400">{text}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          {hydrated && profile && (
            <Link
              href="/dashboard"
              className="rounded-xl bg-amber-400 px-8 py-4 text-lg font-bold text-black transition hover:bg-amber-300"
            >
              Continue learning →
            </Link>
          )}
          <button
            onClick={() => setStage("quiz")}
            className={`rounded-xl px-8 py-4 text-lg font-bold transition ${
              hydrated && profile
                ? "border border-zinc-700 hover:bg-zinc-900"
                : "bg-white text-black hover:bg-zinc-300"
            }`}
          >
            {hydrated && profile ? "Retake assessment" : "Start assessment"}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6">
      <div className="w-full max-w-xl">
        <div className="h-3 w-full rounded-full bg-zinc-800">
          <div
            className="h-3 rounded-full bg-amber-400 transition-all"
            style={{ width: `${((currentQuestion + 1) / assessmentQuestions.length) * 100}%` }}
          />
        </div>
        <p className="mt-2 text-center text-zinc-300">
          Question {currentQuestion + 1} of {assessmentQuestions.length}
        </p>
      </div>

      <QuestionCard
        question={question.question}
        options={question.options}
        selectedOption={selectedOption}
        onSelect={setSelectedOption}
      />

      <div className="flex gap-3">
        <button onClick={handleBack} className="rounded-lg border border-zinc-700 px-6 py-3 font-semibold hover:bg-zinc-900">
          Back
        </button>
        <button
          onClick={handleNext}
          disabled={!selectedOption}
          className="rounded-lg bg-white px-6 py-3 font-semibold text-black disabled:opacity-50"
        >
          {isLast ? "Generate my profile" : "Next"}
        </button>
      </div>
    </main>
  );
}
