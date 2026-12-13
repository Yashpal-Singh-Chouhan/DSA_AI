import { learnerSnapshot } from "./coach";
import { getState } from "./store";
import type {
  ChatMessage,
  CoachNote,
  Difficulty,
  LearningProfile,
  Lesson,
  Problem,
  ProblemVisual,
  Review,
} from "../types";

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "https://dsa-ai-backend-u83q.onrender.com"
).replace(/\/$/, "");

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data.detail === "string") message = data.detail;
    } catch {}
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

/** Madhav's memory of the student, attached to every personalised request. */
const learner = (topic?: string) => learnerSnapshot(getState(), topic);

export const api = {
  profile: (answers: Record<string, string>) =>
    post<LearningProfile>("/generate-profile", { answers }),

  lesson: (profile: LearningProfile | null, topic: string) =>
    post<Lesson>("/generate-lesson", { profile, topic, learner: learner(topic) }),

  problem: (
    profile: LearningProfile | null,
    topic: string,
    difficulty: Difficulty,
    solved: string[],
    focus?: string
  ) =>
    post<Problem>("/generate-problem", { profile, topic, difficulty, solved, focus, learner: learner(topic) }),

  visualize: (profile: LearningProfile | null, topic: string, problem: string) =>
    post<ProblemVisual>("/visualize-problem", { profile, topic, problem, learner: learner(topic) }),

  review: (body: {
    profile: LearningProfile | null;
    topic: string;
    problem: string;
    code: string;
    language: string;
    hintsUsed: number;
    testsPassed?: number;
    testsTotal?: number;
    testReport?: string;
  }) => post<Review>("/review-code", { ...body, learner: learner(body.topic) }),

  chat: (body: {
    profile: LearningProfile | null;
    topic?: string;
    context?: string;
    mode: "learn" | "practice";
    messages: ChatMessage[];
  }) => post<{ reply: string }>("/chat", { ...body, learner: learner(body.topic) }),

  coach: (profile: LearningProfile | null, plan: string[]) =>
    post<CoachNote>("/coach", { profile, plan, learner: learner() }),
};

export function problemToText(p: Problem): string {
  const examples = p.examples
    .map((e, i) => `Example ${i + 1}: Input: ${e.input} -> Output: ${e.output} (${e.explanation})`)
    .join("\n");
  return `${p.title}\n\n${p.statement}\n\n${examples}\n\nConstraints:\n${p.constraints.join("\n")}`;
}
