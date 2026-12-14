"use client";

import { useState } from "react";

/** Shows a recovery code once, with copy/download, and asks the learner to confirm they saved it. */
export default function RecoveryCode({
  code,
  onDone,
  doneLabel = "Continue",
}: {
  code: string;
  onDone: () => void;
  doneLabel?: string;
}) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const download = () => {
    const blob = new Blob(
      [`DSA AI Coach recovery code\n\n${code}\n\nUse it on the "Forgot password?" page if you ever forget your password.\nEach code works once; you'll get a new one after using it.\n`],
      { type: "text/plain" }
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "dsa-ai-coach-recovery-code.txt";
    a.click();
    URL.revokeObjectURL(a.href);
    setSaved(true);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4">
        <p className="mb-1 font-semibold text-amber-200">🔑 Save your recovery code</p>
        <p className="text-sm text-zinc-300">
          If you ever forget your password, this code lets you reset it. It&apos;s shown only once, so keep it
          somewhere safe (a password manager, a note, or a screenshot).
        </p>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-4">
        <code className="select-all font-mono text-xl tracking-widest text-white">{code}</code>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(code);
                setCopied(true);
                setSaved(true);
              } catch {}
            }}
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-800"
          >
            {copied ? "Copied ✓" : "Copy"}
          </button>
          <button type="button" onClick={download} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-800">
            Download
          </button>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-zinc-300">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-4 w-4 accent-amber-400" />
        I&apos;ve saved my recovery code
      </label>
      <button
        type="button"
        disabled={!saved}
        onClick={onDone}
        className="w-full rounded-lg bg-amber-400 py-3 font-semibold text-black transition hover:bg-amber-300 disabled:opacity-40"
      >
        {doneLabel}
      </button>
    </div>
  );
}
