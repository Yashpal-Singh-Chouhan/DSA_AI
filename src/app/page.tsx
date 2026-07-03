"use client";

import { useState } from "react";
import QuestionCard from "./components/QuestionCard";
import { assessmentQuestions } from "./data/assessmentQuestions";

export default function Home() {
  const [started, setStarted] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedOption, setSelectedOption] = useState("");
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [isCompleted, setIsCompleted] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const [lessonStarted, setLessonStarted] = useState(false);
  const [lesson, setLesson] = useState("");

  const handleNext = async () => {
    if (!selectedOption) return;

    const updatedAnswers = {
      ...answers,
      [currentQuestion + 1]: selectedOption,
    };

    setAnswers(updatedAnswers);

    if (currentQuestion === assessmentQuestions.length - 1) {
      setLoading(true);

      try {
        const response = await fetch(
          "https://dsa-ai-backend-u83q.onrender.com/generate-profile",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              answers: updatedAnswers,
            }),
          }
        );

        const data = await response.json();

        setProfile(data);
        setIsCompleted(true);
      } catch (error) {
        console.error(error);
        alert("Failed to generate profile.");
      }

      setLoading(false);
      return;
    }

    setCurrentQuestion(currentQuestion + 1);
    setSelectedOption("");
  };

  const startLearning = () => {
    setLesson(`
# Arrays

## What is an Array?

Imagine a row of lockers in a school.

Locker 0 → 10
Locker 1 → 20
Locker 2 → 30
Locker 3 → 40

An array stores multiple values in contiguous memory locations.

-----------------------------------------------------

## Why do we need Arrays?

Without arrays:

marks1 = 90
marks2 = 85
marks3 = 76
marks4 = 91

With arrays:

marks = [90,85,76,91]

Cleaner.
Faster.
Easier to manage.

-----------------------------------------------------

## Real Life Example

Think of a train coach.

Seat 0
Seat 1
Seat 2
Seat 3
Seat 4

You can directly jump to seat number 3.

Arrays work exactly the same way.

-----------------------------------------------------

## Time Complexity

Access by Index      -> O(1)
Search               -> O(n)
Insert at End        -> O(1)
Insert in Middle     -> O(n)
Delete               -> O(n)

-----------------------------------------------------

## First Problem

Array:

[1,2,3,4,5]

Find the sum of all elements.

Expected Answer:

15
`);

    setLessonStarted(true);
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-5xl font-bold mb-4">
            Generating AI Learning Profile...
          </h1>

          <p className="text-gray-400 text-xl">
            Analyzing learning behavior...
          </p>
        </div>
      </main>
    );
  }

  if (lessonStarted) {
    return (
      <main className="min-h-screen bg-black text-white p-10">
        <div className="max-w-5xl mx-auto bg-zinc-900 p-10 rounded-xl">
          <h1 className="text-5xl font-bold mb-10 text-center">
            Madhav AI Tutor
          </h1>

          <pre className="whitespace-pre-wrap text-xl leading-10">
            {lesson}
          </pre>
        </div>
      </main>
    );
  }

  if (!started) {
    return (
      <main className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6">
        <h1 className="text-7xl font-bold mb-6">
          DSA AI Coach
        </h1>

        <p className="text-xl text-gray-400 text-center max-w-2xl mb-8">
          Understand how you learn before learning DSA.
        </p>

        <div className="text-gray-300 mb-10 space-y-2 text-center">
          <p>✓ Personalized roadmap</p>
          <p>✓ Learning pattern analysis</p>
          <p>✓ AI Powered Mentoring</p>
        </div>

        <button
          onClick={() => setStarted(true)}
          className="px-8 py-4 bg-white text-black rounded-xl font-bold text-lg hover:bg-gray-300 transition"
        >
          Start Assessment
        </button>
      </main>
    );
  }

  if (isCompleted && profile) {
    return (
      <main className="min-h-screen bg-black text-white flex flex-col items-center justify-center gap-6 p-6">
        <h1 className="text-5xl font-bold text-center">
          AI Learning Profile Generated
        </h1>

        <div className="bg-zinc-900 p-8 rounded-xl w-full max-w-4xl space-y-8">
          <div>
            <h2 className="text-2xl font-bold mb-3 text-green-400">
              Learner Type
            </h2>
            <p className="text-gray-300 leading-8">
              {profile.learnerType}
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-bold mb-3 text-blue-400">
              Mentor Style
            </h2>
            <p className="text-gray-300 leading-8">
              {profile.mentorStyle}
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-bold mb-3 text-yellow-400">
              Strength
            </h2>
            <p className="text-gray-300 leading-8">
              {profile.strength}
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-bold mb-3 text-red-400">
              Weakness
            </h2>
            <p className="text-gray-300 leading-8">
              {profile.weakness}
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-bold mb-5 text-purple-400">
              Personalized Roadmap
            </h2>

            <div className="space-y-4">
              {profile.roadmap.map(
                (item: string, index: number) => (
                  <div
                    key={index}
                    className="bg-zinc-800 p-5 rounded-lg border border-zinc-700"
                  >
                    <div className="flex gap-3">
                      <span className="font-bold text-green-400">
                        Step {index + 1}
                      </span>

                      <p className="text-gray-300">
                        {item}
                      </p>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>

          <button
            onClick={startLearning}
            className="mt-6 px-6 py-4 bg-white text-black rounded-lg font-semibold w-full text-xl hover:bg-gray-300 transition"
          >
            Start Learning
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black flex flex-col items-center justify-center p-6 gap-6">
      <div className="w-full max-w-xl">
        <div className="w-full bg-gray-700 rounded-full h-3">
          <div
            className="bg-green-500 h-3 rounded-full transition-all"
            style={{
              width: `${
                ((currentQuestion + 1) /
                  assessmentQuestions.length) *
                100
              }%`,
            }}
          />
        </div>

        <p className="text-white text-center mt-2">
          Question {currentQuestion + 1} of{" "}
          {assessmentQuestions.length}
        </p>
      </div>

      <QuestionCard
        question={
          assessmentQuestions[currentQuestion].question
        }
        options={
          assessmentQuestions[currentQuestion].options
        }
        selectedOption={selectedOption}
        onSelect={setSelectedOption}
      />

      <button
        onClick={handleNext}
        disabled={!selectedOption}
        className="px-6 py-3 bg-white text-black rounded-lg font-semibold disabled:opacity-50"
      >
        {currentQuestion ===
        assessmentQuestions.length - 1
          ? "Generate AI Profile"
          : "Next"}
      </button>
    </main>
  );
}