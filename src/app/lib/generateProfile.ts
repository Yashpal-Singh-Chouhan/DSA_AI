import type { LearningProfile } from "../types";

/** Offline fallback used when the AI backend is unreachable. */
export function generateProfile(
  answers: Record<number, string>
): LearningProfile {
  let learnerType = "Balanced Learner";
  let mentorStyle = "Mixed Teaching";
  let strength = "Adaptability";
  let weakness = "Needs more consistency";

  // Learning style detection
  if (
    answers[4] === "Real life examples" &&
    answers[10] === "I need to know WHY first"
  ) {
    learnerType = "Conceptual Learner";
    mentorStyle = "Madhav Mode";
    strength = "Deep understanding";
  }

  if (
    answers[4] === "Diagrams and visualization" ||
    answers[7] === "Visual diagrams"
  ) {
    learnerType = "Visual Learner";
    mentorStyle = "Diagram Based Teaching";
    strength = "Strong visualization";
  }

  if (
    answers[4] === "Code walkthroughs" ||
    answers[10] === "I learn by practicing"
  ) {
    learnerType = "Hands-On Learner";
    mentorStyle = "Code First Teaching";
    strength = "Fast implementation";
  }

  // Weakness detection
  if (answers[6] === "Look at the solution") {
    weakness = "Looks at solutions too early";
  }

  if (answers[8] === "Procrastination") {
    weakness = "Inconsistent practice habits";
  }

  if (answers[8] === "Fear of difficult problems") {
    weakness = "Avoids challenging questions";
  }

  // Roadmap generation
  let roadmap = [
    "Arrays",
    "Hashing",
    "Two Pointers",
    "Sliding Window",
    "Binary Search",
  ];

  if (answers[3] === "Competitive Programming") {
    roadmap = [
      "Arrays",
      "Greedy",
      "Binary Search",
      "Graphs",
      "Dynamic Programming",
    ];
  }

  if (answers[3] === "Development Interviews") {
    roadmap = [
      "Arrays",
      "Linked List",
      "Trees",
      "Graphs",
      "System Design Basics",
    ];
  }

  const solved = answers[2] ?? "0-10";
  const level: LearningProfile["level"] =
    solved === "100-300" || solved === "300+"
      ? "Advanced"
      : solved === "50-100"
        ? "Intermediate"
        : "Beginner";

  return {
    learnerType,
    mentorStyle,
    strength,
    weakness,
    language: answers[1] && answers[1] !== "Other" ? answers[1] : "Python",
    goal: answers[3] ?? "Better Problem Solving",
    level,
    summary:
      "I couldn't reach the AI right now, so this is a quick offline profile. Retake the assessment later for a fully personalised one.",
    teachingTips: [
      "Explain why before how",
      "Use a visual dry run for every idea",
      "Give hints before solutions",
    ],
    roadmap: roadmap.map((topic) => ({ topic, reason: "" })),
  };
}