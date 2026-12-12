"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { actions, useAppState } from "../lib/store";
import Markdown from "./Markdown";

type Props = {
  chatKey: string;
  topic?: string;
  mode: "learn" | "practice";
  context?: string;
  suggestions?: string[];
};

export default function Chat({ chatKey, topic, mode, context, suggestions = [] }: Props) {
  const state = useAppState();
  const messages = state.chats[chatKey] ?? [];
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length, loading]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || loading) return;
    const next = [...messages, { role: "user" as const, content }];
    actions.setChat(chatKey, next);
    setInput("");
    setError("");
    setLoading(true);
    try {
      const { reply } = await api.chat({ profile: state.profile, topic, context, mode, messages: next });
      actions.setChat(chatKey, [...next, { role: "assistant", content: reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full min-h-[28rem] flex-col rounded-2xl border border-zinc-800 bg-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 font-bold text-black">
            M
          </div>
          <div>
            <p className="text-sm font-semibold">Ask Madhav</p>
            <p className="text-xs text-zinc-500">{mode === "practice" ? "Hints, not spoilers" : "Ask any doubt"}</p>
          </div>
        </div>
        {messages.length > 0 && (
          <button className="text-xs text-zinc-500 hover:text-zinc-300" onClick={() => actions.setChat(chatKey, [])}>
            Clear
          </button>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="text-sm text-zinc-500">
            {mode === "practice"
              ? "Stuck? Tell me what you've tried and I'll nudge you in the right direction."
              : "Didn't get something? Ask me, and I'll explain it another way."}
          </p>
        )}
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="ml-8 rounded-xl rounded-tr-sm bg-zinc-700 px-3 py-2 text-sm">
              {m.content}
            </div>
          ) : (
            <div key={i} className="mr-4 rounded-xl rounded-tl-sm bg-zinc-800 px-3 py-2">
              <Markdown className="prose-sm">{m.content}</Markdown>
            </div>
          )
        )}
        {loading && <div className="mr-4 animate-pulse rounded-xl bg-zinc-800 px-3 py-2 text-sm text-zinc-400">Madhav is thinking…</div>}
        {error && <div className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>}
        <div ref={endRef} />
      </div>

      {suggestions.length > 0 && messages.length === 0 && (
        <div className="flex flex-wrap gap-2 px-4 pb-2">
          {suggestions.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              className="rounded-full border border-zinc-700 px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        className="flex gap-2 border-t border-zinc-800 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your doubt…"
          className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-amber-400"
        />
        <button
          disabled={loading || !input.trim()}
          className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-black disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </div>
  );
}
