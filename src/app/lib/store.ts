"use client";

import { useSyncExternalStore } from "react";
import type {
  ChatMessage,
  LearningProfile,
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
  lastVisited?: number;
};

export type PracticeState = {
  problem?: Problem;
  code: string;
  hintsShown: number;
  review?: Review;
  visual?: ProblemVisual;
};

export type AppState = {
  profile: LearningProfile | null;
  progress: Record<string, TopicProgress>;
  lessons: Record<string, Lesson>;
  practice: Record<string, PracticeState>;
  chats: Record<string, ChatMessage[]>;
  explore: { problem: string; visual?: ProblemVisual };
};

const KEY = "dsa-ai-state-v1";

const EMPTY: AppState = {
  profile: null,
  progress: {},
  lessons: {},
  practice: {},
  chats: {},
  explore: { problem: "" },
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

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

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
  setChat(key: string, messages: ChatMessage[]) {
    update((s) => ({ ...s, chats: { ...s.chats, [key]: messages } }));
  },
  setExplore(explore: AppState["explore"]) {
    update((s) => ({ ...s, explore }));
  },
  reset() {
    update(() => EMPTY);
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
