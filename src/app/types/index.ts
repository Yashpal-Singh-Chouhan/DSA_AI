export type RoadmapItem = { topic: string; reason: string };

export type LearningProfile = {
  learnerType: string;
  mentorStyle: string;
  strength: string;
  weakness: string;
  language: string;
  goal: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  summary: string;
  teachingTips: string[];
  roadmap: RoadmapItem[];
};

export type FrameKind =
  | "array"
  | "stack"
  | "queue"
  | "linkedlist"
  | "hashmap"
  | "tree"
  | "graph"
  | "grid";

export type Frame = {
  title: string;
  narration: string;
  kind: FrameKind;
  cells: string[];
  highlight: number[];
  pointers: { label: string; index: number }[];
  edges: { source: number; target: number }[];
  variables: { name: string; value: string }[];
};

export type Visualization = { title: string; frames: Frame[] };

export type QuizQuestion = {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
};

export type Lesson = {
  title: string;
  analogy: string;
  content: string;
  visualization: Visualization;
  complexity: { operation: string; time: string; space: string }[];
  keyTakeaways: string[];
  quiz: QuizQuestion[];
  exercise: string;
};

export type Difficulty = "Easy" | "Medium" | "Hard";

export type ProblemTest = { args: string; expected: string; isExample: boolean };

export type Problem = {
  title: string;
  difficulty: Difficulty;
  story: string;
  statement: string;
  examples: { input: string; output: string; explanation: string }[];
  constraints: string[];
  starterCode: string;
  language: string;
  hints: string[];
  pattern: string;
  /** Present on problems generated since tests were introduced. */
  functionName?: string;
  params?: string[];
  tests?: ProblemTest[];
  /** True when example outputs were computed by actually running a reference solution. */
  verified?: boolean;
};

export type TestOutcome = ProblemTest & {
  status: "pass" | "fail" | "error" | "timeout" | "skipped";
  actual?: string;
  error?: string;
  stdout?: string;
};

export type ProblemVisual = { intuition: string; visualization: Visualization };

export type Review = {
  verdict: "correct" | "partially_correct" | "incorrect";
  score: number;
  summary: string;
  issues: string[];
  mistakePatterns?: string[];
  timeComplexity: string;
  spaceComplexity: string;
  nextStep: string;
};

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type CoachNote = { message: string; focus: string[]; patternInsight: string };

export type Attempt = {
  title: string;
  difficulty: Difficulty;
  verdict: Review["verdict"];
  score: number;
  hints: number;
  passed?: number;
  total?: number;
  at: number;
};

export type Mistake = {
  topic: string;
  text: string;
  source: "quiz" | "review";
  at: number;
  /** How many times this exact mistake has happened (recurring mistakes matter most). */
  count?: number;
};
