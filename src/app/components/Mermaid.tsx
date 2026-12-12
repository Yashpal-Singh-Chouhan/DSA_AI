"use client";

import { useEffect, useId, useState } from "react";

let initialized = false;

export default function Mermaid({ chart }: { chart: string }) {
  const id = "mmd" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [result, setResult] = useState<{ chart: string; svg?: string; failed?: boolean }>();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const mermaid = (await import("mermaid")).default;
        if (!initialized) {
          mermaid.initialize({ startOnLoad: false, theme: "dark", securityLevel: "strict" });
          initialized = true;
        }
        const valid = await mermaid.parse(chart, { suppressErrors: true });
        if (!valid) throw new Error("invalid diagram");
        const { svg } = await mermaid.render(id, chart);
        if (!cancelled) setResult({ chart, svg });
      } catch {
        if (!cancelled) setResult({ chart, failed: true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chart, id]);

  const current = result?.chart === chart ? result : undefined;

  if (current?.failed) {
    return (
      <pre className="text-sm">
        <code>{chart}</code>
      </pre>
    );
  }

  if (!current?.svg) {
    return <div className="my-4 h-24 rounded-lg bg-zinc-800/50 animate-pulse" />;
  }

  return (
    <div
      className="my-4 flex justify-center overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 p-4 not-prose"
      dangerouslySetInnerHTML={{ __html: current.svg }}
    />
  );
}
