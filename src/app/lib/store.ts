"use client";

import { useSyncExternalStore } from "react";
import type {
  Attempt,
  ChatMessage,
  CoachNote,
  LearningProfile,
  Mistake,
  TestOutcome,
  Lesson,
  Problem,
  ProblemVisual,
  Review,
} from "../types";

export type TopicProgress = {
  lessonDone: boolean;
  quizScore?: number;
  quizTotal?: number;
  problemsSolved: string[];
  problemsAttempted: number;
  attempts?: Attempt[];
  lastVisited?: number;
};

export type PracticeState = {
  problem?: Problem;
  code: string;
  hintsShown: number;
  review?: Review;
  visual?: ProblemVisual;
  testResults?: TestOutcome[];
  /** Last dashboard drill (?focus=) already used, so it isn't applied twice. */
  focus?: string;
  /** The weakness the current problem drills, if any. */
  drill?: string;
};

export type AppState = {
  profile: LearningProfile | null;
  progress: Record<string, TopicProgress>;
  lessons: Record<string, Lesson>;
  practice: Record<string, PracticeState>;
  chats: Record<string, ChatMessage[]>;
  explore: { problem: string; visual?: ProblemVisual };
  /** Madhav's memory of real mistakes, newest last. */
  mistakes: Mistake[];
  /** Local dates (YYYY-MM-DD) with real learning activity, for streaks. */
  activityDays: string[];
  coach?: { day: string; note: CoachNote };
  /** Where the learner was last, for "pick up where you left off". */
  last?: { href: string; label: string; at: number };
  /** Paused periods: streaks and revision clocks are frozen while paused. */
  pauses: { from: number; to?: number }[];
};

const KEY = "dsa-ai-state-v1";

const EMPTY: AppState = {
  profile: null,
  progress: {},
  lessons: {},
  practice: {},
  chats: {},
  explore: { problem: "" },
  mistakes: [],
  activityDays: [],
  pauses: [],
};

let state: AppState | null = null;
const listeners = new Set<() => void>();

function load(): AppState {
  if (state) return state;
  try {
    const raw = localStorage.getItem(KEY);
    state = raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    state = EMPTY;
  }
  return state!;
}

function update(fn: (s: AppState) => AppState) {
  state = fn(load());
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full: drop cached lessons (they can be regenerated) and retry.
    state = { ...state, lessons: {} };
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
  }
  listeners.forEach((l) => l());
}

/** For account sync: called after every local change. */
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getState(): AppState {
  return load();
}

export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, load, () => EMPTY);
}

/** False during server render / first hydration pass, true once localStorage is readable. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

const blankProgress: TopicProgress = {
  lessonDone: false,
  problemsSolved: [],
  problemsAttempted: 0,
};

const blankPractice: PracticeState = { code: "", hintsShown: 0 };

export const actions = {
  setProfile(profile: LearningProfile) {
    update((s) => ({ ...s, profile }));
  },
  updateProgress(topic: string, patch: Partial<TopicProgress>) {
    update((s) => ({
      ...s,
      progress: {
        ...s.progress,
        [topic]: { ...blankProgress, ...s.progress[topic], ...patch, lastVisited: Date.now() },
      },
    }));
  },
  markSolved(topic: string, title: string) {
    const cur = { ...blankProgress, ...load().progress[topic] };
    if (!cur.problemsSolved.includes(title)) {
      actions.updateProgress(topic, { problemsSolved: [...cur.problemsSolved, title] });
    }
  },
  cacheLesson(topic: string, lesson: Lesson | null) {
    update((s) => {
      const lessons = { ...s.lessons };
      if (lesson) lessons[topic] = lesson;
      else delete lessons[topic];
      return { ...s, lessons };
    });
  },
  setPractice(topic: string, patch: Partial<PracticeState>) {
    update((s) => ({
      ...s,
      practice: {
        ...s.practice,
        [topic]: { ...blankPractice, ...s.practice[topic], ...patch },
      },
    }));
  },
  /** Record a real learning action: counts toward the streak. */
  logActivity() {
    const d = today();
    if (load().activityDays.includes(d)) return;
    update((s) => ({ ...s, activityDays: [...s.activityDays, d].slice(-400) }));
  },
  recordAttempt(topic: string, attempt: Attempt) {
    const cur = { ...blankProgress, ...load().progress[topic] };
    actions.updateProgress(topic, {
      attempts: [...(cur.attempts ?? []), attempt].slice(-50),
      problemsAttempted: cur.problemsAttempted + 1,
    });
    if (attempt.verdict === "correct") actions.markSolved(topic, attempt.title);
    actions.logActivity();
  },
  addMistakes(topic: string, texts: string[], source: Mistake["source"]) {
    const clean = texts.map((t) => t.trim()).filter(Boolean);
    if (!clean.length) return;
    const at = Date.now();
    const key = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    update((s) => {
      let mistakes = s.mistakes;
      for (const text of new Set(clean)) {
        // A repeat moves to the newest position and counts up, instead of a duplicate row.
        const prev = mistakes.find((m) => m.topic === topic && key(m.text) === key(text));
        mistakes = [
          ...mistakes.filter((m) => m !== prev),
          { topic, text, source, at, count: (prev?.count ?? 1) + (prev ? 1 : 0) },
        ];
      }
      return { ...s, mistakes: mistakes.slice(-60) };
    });
  },
  setCoachNote(note: CoachNote) {
    update((s) => ({ ...s, coach: { day: today(), note } }));
  },
  setChat(key: string, messages: ChatMessage[]) {
    update((s) => ({ ...s, chats: { ...s.chats, [key]: messages } }));
  },
  setExplore(explore: AppState["explore"]) {
    update((s) => ({ ...s, explore }));
  },
  reset() {
    update(() => EMPTY);
  },
  /** Replace everything, e.g. with progress loaded from the learner's account. */
  replace(next: Partial<AppState>) {
    update(() => ({ ...EMPTY, ...next }));
  },
  /** Start over: wipe the journey (profile, progress, memory) but keep nothing else either. */
  startOver() {
    update(() => EMPTY);
  },
  setLast(href: string, label: string) {
    const cur = load().last;
    if (cur?.href === href && Date.now() - cur.at < 60_000) return; // avoid churn on re-renders
    update((s) => ({ ...s, last: { href, label, at: Date.now() } }));
  },
  pause() {
    if (isPaused(load())) return;
    update((s) => ({ ...s, pauses: [...s.pauses, { from: Date.now() }] }));
  },
  resume() {
    update((s) => ({ ...s, pauses: s.pauses.map((p) => (p.to ? p : { ...p, to: Date.now() })) }));
  },
};

export function getProgress(s: AppState, topic: string): TopicProgress {
  return { ...blankProgress, ...s.progress[topic] };
}

/** Accepts profiles from older versions (roadmap as string[]) and fills missing fields. */
export function normalizeProfile(p: Partial<LearningProfile> & { roadmap?: unknown }): LearningProfile {
  const roadmap = Array.isArray(p.roadmap)
    ? p.roadmap.map((r) =>
        typeof r === "string" ? { topic: r, reason: "" } : (r as LearningProfile["roadmap"][number])
      )
    : [];
  return {
    learnerType: p.learnerType ?? "Balanced Learner",
    mentorStyle: p.mentorStyle ?? "Adaptive",
    strength: p.strength ?? "",
    weakness: p.weakness ?? "",
    language: p.language ?? "Python",
    goal: p.goal ?? "Better problem solving",
    level: p.level ?? "Beginner",
    summary: p.summary ?? "",
    teachingTips: p.teachingTips ?? [],
    roadmap,
  };
}

export const topicHref = (base: "learn" | "practice", topic: string) =>
  `/${base}/${encodeURIComponent(topic)}`;

export function decodeTopic(raw: string | string[] | undefined): string {
  const s = Array.isArray(raw) ? raw[0] : raw ?? "";
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export function isPaused(s: AppState): boolean {
  return s.pauses.some((p) => !p.to);
}

export function pausedSince(s: AppState): number | undefined {
  return s.pauses.find((p) => !p.to)?.from;
}
