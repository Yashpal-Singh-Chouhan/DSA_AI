/**
 * The learner model: turns raw activity (lessons, quizzes, graded submissions, mistakes) into
 * mastery, revision schedules, adaptive difficulty and a daily plan. A compact snapshot of it is
 * sent with every AI request so Madhav remembers the student.
 */
import type { Difficulty } from "../types";
import { getProgress, isPaused, today, topicHref, type AppState, type TopicProgress } from "./store";

type Pause = AppState["pauses"][number];

/** Milliseconds of [from, to] that fell inside a paused period. */
export function pausedMs(pauses: Pause[], from: number, to: number): number {
  return pauses.reduce((sum, p) => {
    const start = Math.max(from, p.from);
    const end = Math.min(to, p.to ?? to);
    return sum + Math.max(0, end - start);
  }, 0);
}

const DAY = 86_400_000;
const POINTS: Record<Difficulty, number> = { Easy: 12, Medium: 20, Hard: 30 };
const ORDER: Difficulty[] = ["Easy", "Medium", "Hard"];

/** 0-100: 15 for the lesson, 25 for the quiz, 60 for solved practice (harder and fewer hints is worth more). */
export function mastery(p: TopicProgress): number {
  const lesson = p.lessonDone ? 1 : 0;
  const quiz = p.quizTotal ? (p.quizScore ?? 0) / p.quizTotal : 0;

  const best = new Map<string, number>();
  for (const a of p.attempts ?? []) {
    if (a.verdict !== "correct") continue;
    const pts = POINTS[a.difficulty] * Math.max(0.4, 1 - 0.2 * a.hints);
    best.set(a.title, Math.max(best.get(a.title) ?? 0, pts));
  }
  // Solves recorded before attempts existed count as hint-free Easy.
  for (const t of p.problemsSolved) if (!best.has(t)) best.set(t, POINTS.Easy);
  const practicePts = [...best.values()].reduce((a, b) => a + b, 0);

  return Math.round(15 * lesson + 25 * quiz + 60 * Math.min(1, practicePts / 50));
}

export function lastPracticed(p: TopicProgress): number | undefined {
  const at = [...(p.attempts ?? []).map((a) => a.at), p.lastVisited ?? 0];
  const last = Math.max(...at);
  return last > 0 ? last : undefined;
}

/** Spaced repetition: the stronger the topic, the longer before it needs revising (1 → 32 days). */
export function revisionInterval(m: number): number {
  return m < 20 ? 1 : Math.round(2 ** (m / 20));
}

export function overdueDays(p: TopicProgress, now = Date.now(), pauses: Pause[] = []): number {
  const touched = p.lessonDone || (p.attempts?.length ?? 0) > 0;
  const last = lastPracticed(p);
  if (!touched || !last) return 0;
  // Time spent paused doesn't count: a holiday shouldn't make everything overdue.
  const elapsed = (now - last - pausedMs(pauses, last, now)) / DAY;
  return Math.max(0, elapsed - revisionInterval(mastery(p)));
}

/** Step up after two clean solves, step down after two misses, otherwise hold. */
export function recommendedDifficulty(p: TopicProgress, level: string = "Beginner"): Difficulty {
  const recent = (p.attempts ?? []).slice(-2);
  if (recent.length === 0) {
    if (level === "Advanced") return "Medium";
    if (level === "Intermediate" && mastery(p) >= 30) return "Medium";
    return "Easy";
  }
  const cur = ORDER.indexOf(recent[recent.length - 1].difficulty);
  const sameLevel = recent.length === 2 && recent.every((a) => a.difficulty === ORDER[cur]);
  if (sameLevel && recent.every((a) => a.verdict === "correct" && a.hints <= 1)) return ORDER[Math.min(2, cur + 1)];
  if (sameLevel && recent.every((a) => a.verdict !== "correct")) return ORDER[Math.max(0, cur - 1)];
  return ORDER[cur];
}

export function streak(days: string[], pauses: Pause[] = []): number {
  const set = new Set(days);
  const paused = (d: Date) => {
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return pausedMs(pauses, start, start + DAY) > 0;
  };
  const d = new Date();
  if (!set.has(today(d))) d.setDate(d.getDate() - 1); // today not done yet: streak still alive from yesterday
  let n = 0;
  for (let guard = 0; guard < 800; guard++) {
    if (set.has(today(d))) n++;
    else if (!paused(d)) break; // paused days bridge the streak without counting
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function touchedTopics(s: AppState): string[] {
  return Object.keys(s.progress).filter((t) => {
    const p = getProgress(s, t);
    return p.lessonDone || p.quizTotal || (p.attempts?.length ?? 0) > 0 || p.problemsSolved.length > 0;
  });
}

/** Compact, prompt-friendly memory of the learner. */
export function learnerSnapshot(s: AppState, currentTopic?: string) {
  const now = Date.now();
  const topics = touchedTopics(s)
    .map((topic) => {
      const p = getProgress(s, topic);
      const last = lastPracticed(p);
      return {
        topic,
        mastery: mastery(p),
        solved: p.problemsSolved.length,
        quiz: p.quizTotal ? `${p.quizScore}/${p.quizTotal}` : undefined,
        daysSincePractice: last ? Math.floor((now - last) / DAY) : undefined,
      };
    })
    .sort((a, b) => (a.daysSincePractice ?? 99) - (b.daysSincePractice ?? 99))
    .slice(0, 12);

  const snapshot: Record<string, unknown> = {
    streakDays: streak(s.activityDays, s.pauses),
    paused: isPaused(s) || undefined,
    totalSolved: Object.values(s.progress).reduce((n, p) => n + (p.problemsSolved?.length ?? 0), 0),
    topics,
    strongTopics: topics.filter((t) => t.mastery >= 70).map((t) => t.topic),
    weakTopics: topics.filter((t) => t.mastery < 40).map((t) => t.topic),
    recentMistakes: s.mistakes.slice(-8).map((m) => `${m.topic}: ${m.text}${(m.count ?? 1) > 1 ? ` (x${m.count}, recurring)` : ""}`),
  };

  if (currentTopic) {
    const p = getProgress(s, currentTopic);
    snapshot.currentTopic = {
      topic: currentTopic,
      mastery: mastery(p),
      recommendedDifficulty: recommendedDifficulty(p, s.profile?.level),
      recentAttempts: (p.attempts ?? []).slice(-3).map(
        (a) => `${a.title} (${a.difficulty}): ${a.verdict}, ${a.hints} hints${a.total ? `, tests ${a.passed}/${a.total}` : ""}`
      ),
      mistakesHere: s.mistakes.filter((m) => m.topic === currentTopic).slice(-5).map((m) => m.text),
    };
  }
  return snapshot;
}

export type PlanItem = {
  kind: "revise" | "learn" | "practice" | "drill";
  topic: string;
  label: string;
  why: string;
  href: string;
};

/** Up to 4 concrete tasks for today, most important first. */
export function todaysPlan(s: AppState): PlanItem[] {
  const profile = s.profile;
  if (!profile || isPaused(s)) return [];
  const items: PlanItem[] = [];
  const used = new Set<string>();
  const add = (item: PlanItem) => {
    // One card per topic (a drill is about a mistake, so it may share a topic).
    const key = item.kind === "drill" ? "drill" : item.topic;
    if (used.has(key) || items.length >= 4) return;
    used.add(key);
    items.push(item);
  };
  const practiceHref = (topic: string, extra: Record<string, string> = {}) => {
    const q = new URLSearchParams(extra).toString();
    return topicHref("practice", topic) + (q ? `?${q}` : "");
  };

  // 1. Revision that is due, most overdue first.
  touchedTopics(s)
    .map((topic) => ({ topic, overdue: overdueDays(getProgress(s, topic), Date.now(), s.pauses) }))
    .filter((t) => t.overdue > 0)
    .sort((a, b) => b.overdue - a.overdue)
    .slice(0, 2)
    .forEach(({ topic }) => {
      const p = getProgress(s, topic);
      const d = recommendedDifficulty(p, profile.level);
      add({
        kind: "revise",
        topic,
        label: `Revise ${topic}`,
        why: `Mastery ${mastery(p)}%: one ${d} problem now locks it into long-term memory before it fades.`,
        href: practiceHref(topic, { difficulty: d }),
      });
    });

  // 2. A drill aimed at the most recent recurring mistake.
  const recent = s.mistakes.filter((m) => Date.now() - m.at < 14 * DAY);
  if (recent.length) {
    const counts = new Map<string, number>();
    recent.forEach((m) => counts.set(m.topic, (counts.get(m.topic) ?? 0) + 1));
    const topic = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const mistake = [...recent].reverse().find((m) => m.topic === topic && m.source === "review") ??
      [...recent].reverse().find((m) => m.topic === topic)!;
    add({
      kind: "drill",
      topic,
      label: `Drill: ${mistake.text.length > 60 ? mistake.text.slice(0, 57) + "…" : mistake.text}`,
      why: `${(mistake.count ?? 1) > 1 ? `This has happened ${mistake.count} times` : "You slipped on this"} in ${topic} recently. A problem built around exactly this pitfall.`,
      href: practiceHref(topic, { focus: mistake.text }),
    });
  }

  // 3. Practice the current topic until it is solid.
  const roadmap = profile.roadmap;
  const weak = roadmap.find((r) => {
    const p = getProgress(s, r.topic);
    return p.lessonDone && mastery(p) < 60;
  });
  if (weak) {
    const p = getProgress(s, weak.topic);
    const d = recommendedDifficulty(p, profile.level);
    add({
      kind: "practice",
      topic: weak.topic,
      label: `Practice ${weak.topic} (${d})`,
      why: `Lesson done, mastery ${mastery(p)}%. Solving builds it to 60%+ before you move on.`,
      href: practiceHref(weak.topic, { difficulty: d }),
    });
  }

  // 4. The next new lesson on the roadmap.
  const next = roadmap.find((r) => !getProgress(s, r.topic).lessonDone);
  if (next) {
    add({
      kind: "learn",
      topic: next.topic,
      label: `Learn ${next.topic}`,
      why: next.reason || "Next on your roadmap.",
      href: topicHref("learn", next.topic),
    });
  }
  return items;
}
