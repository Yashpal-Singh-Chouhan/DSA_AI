"use client";

import { useEffect, useState } from "react";
import type { Frame, Visualization } from "../types";

const SPEEDS = [
  { label: "0.5x", ms: 3200 },
  { label: "1x", ms: 2000 },
  { label: "2x", ms: 1000 },
];

const isNull = (v: string) => !v || ["null", "none", "nil", "-"].includes(v.trim().toLowerCase());

function cellClass(active: boolean) {
  return active
    ? "border-amber-400 bg-amber-400/20 text-amber-100 scale-110 shadow-[0_0_20px_rgba(251,191,36,0.35)]"
    : "border-zinc-600 bg-zinc-800 text-zinc-100";
}

function PointerTags({ frame, index }: { frame: Frame; index: number }) {
  const ptrs = frame.pointers.filter((p) => p.index === index);
  return (
    <div className="flex min-h-10 flex-col items-center gap-0.5">
      {ptrs.map((p) => (
        <span key={p.label} className="text-xs font-semibold text-sky-300 leading-tight">
          ▲ {p.label}
        </span>
      ))}
    </div>
  );
}

function Cell({ value, active, index, showIndex = true }: { value: string; active: boolean; index: number; showIndex?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className={`flex h-12 min-w-12 items-center justify-center rounded-lg border-2 px-2 font-mono text-lg transition-all duration-500 ${cellClass(active)}`}
      >
        {value}
      </div>
      {showIndex && <span className="text-xs text-zinc-500">{index}</span>}
    </div>
  );
}

function ArrayView({ frame }: { frame: Frame }) {
  return (
    <div className="flex flex-wrap items-start justify-center gap-2">
      {frame.cells.map((c, i) => (
        <div key={i} className="flex flex-col items-center">
          <Cell value={c} index={i} active={frame.highlight.includes(i)} />
          <PointerTags frame={frame} index={i} />
        </div>
      ))}
    </div>
  );
}

function LinkedListView({ frame }: { frame: Frame }) {
  return (
    <div className="flex flex-wrap items-start justify-center gap-1">
      {frame.cells.map((c, i) => (
        <div key={i} className="flex items-start">
          <div className="flex flex-col items-center">
            <Cell value={c} index={i} active={frame.highlight.includes(i)} showIndex={false} />
            <PointerTags frame={frame} index={i} />
          </div>
          <span className="mx-1 mt-3 text-xl text-zinc-500">→</span>
        </div>
      ))}
      <span className="mt-3 font-mono text-zinc-500">null</span>
    </div>
  );
}

function StackView({ frame }: { frame: Frame }) {
  const items = frame.cells.map((c, i) => ({ c, i })).reverse();
  return (
    <div className="flex flex-col items-center">
      <div className="flex w-40 flex-col gap-1 rounded-b-xl border-x-2 border-b-2 border-zinc-600 p-2">
        {items.length === 0 && <div className="py-3 text-center text-sm text-zinc-500">empty</div>}
        {items.map(({ c, i }, k) => (
          <div key={i} className="flex items-center gap-2">
            <div
              className={`flex h-10 flex-1 items-center justify-center rounded-md border-2 font-mono transition-all duration-500 ${cellClass(frame.highlight.includes(i))}`}
            >
              {c}
            </div>
            {k === 0 && <span className="text-xs font-semibold text-sky-300">← top</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function QueueView({ frame }: { frame: Frame }) {
  const n = frame.cells.length;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex items-center gap-2 rounded-xl border-y-2 border-zinc-600 px-3 py-2">
        <span className="text-xs text-zinc-500">out ←</span>
        {n === 0 && <span className="text-sm text-zinc-500">empty</span>}
        {frame.cells.map((c, i) => (
          <div key={i} className="flex flex-col items-center">
            <Cell value={c} index={i} active={frame.highlight.includes(i)} showIndex={false} />
            <span className="text-xs text-sky-300">{i === 0 ? "front" : i === n - 1 ? "rear" : ""}</span>
          </div>
        ))}
        <span className="text-xs text-zinc-500">← in</span>
      </div>
    </div>
  );
}

function HashMapView({ frame }: { frame: Frame }) {
  return (
    <div className="mx-auto w-full max-w-sm overflow-hidden rounded-xl border border-zinc-700">
      <div className="grid grid-cols-2 bg-zinc-800 text-xs uppercase tracking-wide text-zinc-400">
        <div className="px-4 py-2">Key</div>
        <div className="px-4 py-2">Value</div>
      </div>
      {frame.cells.length === 0 && <div className="px-4 py-3 text-sm text-zinc-500">empty</div>}
      {frame.cells.map((c, i) => {
        const at = c.indexOf(":");
        const [k, v] = at === -1 ? [c, ""] : [c.slice(0, at), c.slice(at + 1)];
        const active = frame.highlight.includes(i);
        return (
          <div
            key={i}
            className={`grid grid-cols-2 border-t border-zinc-800 font-mono transition-colors duration-500 ${active ? "bg-amber-400/20 text-amber-100" : ""}`}
          >
            <div className="px-4 py-2">{k.trim()}</div>
            <div className="px-4 py-2">{v.trim()}</div>
          </div>
        );
      })}
    </div>
  );
}

function GridView({ frame }: { frame: Frame }) {
  return (
    <div className="flex flex-col items-center gap-1">
      {frame.cells.map((row, r) => (
        <div key={r} className="flex gap-1">
          {row.split(",").map((v, c) => (
            <div
              key={c}
              className={`flex h-10 min-w-10 items-center justify-center rounded border font-mono text-sm transition-all duration-500 ${cellClass(frame.highlight.includes(r))}`}
            >
              {v.trim()}
            </div>
          ))}
          <PointerTags frame={frame} index={r} />
        </div>
      ))}
    </div>
  );
}

function SvgNode({ x, y, label, active, tags }: { x: number; y: number; label: string; active: boolean; tags: string[] }) {
  return (
    <g style={{ transition: "all 0.5s" }}>
      <circle
        cx={x}
        cy={y}
        r={22}
        className={active ? "fill-amber-400/25 stroke-amber-400" : "fill-zinc-800 stroke-zinc-500"}
        strokeWidth={2.5}
      />
      <text x={x} y={y + 5} textAnchor="middle" className="fill-zinc-100 font-mono text-sm">
        {label}
      </text>
      {tags.length > 0 && (
        <text x={x} y={y + 40} textAnchor="middle" className="fill-sky-300 text-xs font-semibold">
          {tags.join(", ")}
        </text>
      )}
    </g>
  );
}

function TreeView({ frame }: { frame: Frame }) {
  const W = 640;
  const levelH = 80;
  const nodes = frame.cells
    .map((v, i) => {
      const d = Math.floor(Math.log2(i + 1));
      const pos = i - (2 ** d - 1);
      return { v, i, d, x: ((pos + 0.5) * W) / 2 ** d, y: 34 + d * levelH };
    })
    .filter((n) => !isNull(n.v));
  const byIndex = new Map(nodes.map((n) => [n.i, n]));
  const depth = Math.max(0, ...nodes.map((n) => n.d));
  const tags = (i: number) => frame.pointers.filter((p) => p.index === i).map((p) => p.label);

  return (
    <svg viewBox={`0 0 ${W} ${depth * levelH + 80}`} className="mx-auto w-full max-w-2xl">
      {nodes.map((n) => {
        const parent = n.i > 0 ? byIndex.get((n.i - 1) >> 1) : undefined;
        return parent ? (
          <line key={`e${n.i}`} x1={parent.x} y1={parent.y} x2={n.x} y2={n.y} className="stroke-zinc-600" strokeWidth={2} />
        ) : null;
      })}
      {nodes.map((n) => (
        <SvgNode key={n.i} x={n.x} y={n.y} label={n.v} active={frame.highlight.includes(n.i)} tags={tags(n.i)} />
      ))}
    </svg>
  );
}

function GraphView({ frame }: { frame: Frame }) {
  const W = 520;
  const H = 360;
  const n = frame.cells.length;
  const r = Math.min(W, H) / 2 - 50;
  const pts = frame.cells.map((_, i) => {
    const a = (2 * Math.PI * i) / Math.max(n, 1) - Math.PI / 2;
    return { x: W / 2 + r * Math.cos(a), y: H / 2 + r * Math.sin(a) };
  });
  const tags = (i: number) => frame.pointers.filter((p) => p.index === i).map((p) => p.label);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-xl">
      {frame.edges
        .filter((e) => pts[e.source] && pts[e.target])
        .map((e, k) => {
          const hot = frame.highlight.includes(e.source) && frame.highlight.includes(e.target);
          return (
            <line
              key={k}
              x1={pts[e.source].x}
              y1={pts[e.source].y}
              x2={pts[e.target].x}
              y2={pts[e.target].y}
              className={hot ? "stroke-amber-400" : "stroke-zinc-600"}
              strokeWidth={hot ? 3 : 2}
            />
          );
        })}
      {frame.cells.map((c, i) => (
        <SvgNode key={i} x={pts[i].x} y={pts[i].y} label={c} active={frame.highlight.includes(i)} tags={tags(i)} />
      ))}
    </svg>
  );
}

function FrameView({ frame }: { frame: Frame }) {
  switch (frame.kind) {
    case "stack":
      return <StackView frame={frame} />;
    case "queue":
      return <QueueView frame={frame} />;
    case "linkedlist":
      return <LinkedListView frame={frame} />;
    case "hashmap":
      return <HashMapView frame={frame} />;
    case "tree":
      return <TreeView frame={frame} />;
    case "graph":
      return <GraphView frame={frame} />;
    case "grid":
      return <GridView frame={frame} />;
    default:
      return <ArrayView frame={frame} />;
  }
}

export default function Visualizer({ viz }: { viz: Visualization }) {
  const frames = viz?.frames ?? [];
  const last = frames.length - 1;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      if (step >= last) setPlaying(false);
      else setStep((s) => s + 1);
    }, SPEEDS[speed].ms);
    return () => clearTimeout(t);
  }, [playing, step, last, speed]);

  if (frames.length === 0) return null;
  const frame = frames[Math.min(step, last)];
  const outOfRange = frame.pointers.filter(
    (p) => frame.kind !== "stack" && frame.kind !== "queue" && (p.index < 0 || p.index >= frame.cells.length)
  );

  const btn = "rounded-lg border border-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-800 disabled:opacity-40";

  return (
    <section className="rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900 to-zinc-950 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <span className="rounded bg-amber-400/15 px-2 py-0.5 text-xs uppercase tracking-wider text-amber-300">
            Visual dry run
          </span>
          {viz.title}
        </h3>
        <span className="text-sm text-zinc-400">
          Step {step + 1} / {frames.length}
        </span>
      </div>

      <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
        <div
          className="h-full rounded-full bg-amber-400 transition-all duration-500"
          style={{ width: `${((step + 1) / frames.length) * 100}%` }}
        />
      </div>

      <h4 className="mb-4 text-center font-medium text-zinc-200">{frame.title}</h4>

      <div className="flex min-h-40 items-center justify-center overflow-x-auto py-4">
        <FrameView frame={frame} />
      </div>

      {(frame.variables.length > 0 || outOfRange.length > 0) && (
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {frame.variables.map((v) => (
            <span key={v.name} className="rounded-full border border-zinc-700 bg-zinc-800 px-3 py-1 font-mono text-sm">
              <span className="text-sky-300">{v.name}</span> = {v.value}
            </span>
          ))}
          {outOfRange.map((p) => (
            <span key={p.label} className="rounded-full border border-zinc-700 px-3 py-1 font-mono text-sm text-zinc-400">
              {p.label} = {p.index} (out of range)
            </span>
          ))}
        </div>
      )}

      <p className="mt-4 rounded-xl bg-zinc-800/60 p-4 leading-7 text-zinc-200">{frame.narration}</p>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button className={btn} onClick={() => { setPlaying(false); setStep(0); }} disabled={step === 0}>
          ⏮ Reset
        </button>
        <button className={btn} onClick={() => { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }} disabled={step === 0}>
          ◀ Prev
        </button>
        <button
          className="rounded-lg bg-amber-400 px-4 py-1.5 text-sm font-semibold text-black hover:bg-amber-300"
          onClick={() => {
            if (step >= last) setStep(0);
            setPlaying((p) => !p);
          }}
        >
          {playing ? "⏸ Pause" : step >= last ? "↻ Replay" : "▶ Play"}
        </button>
        <button className={btn} onClick={() => { setPlaying(false); setStep((s) => Math.min(last, s + 1)); }} disabled={step >= last}>
          Next ▶
        </button>
        <select
          className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm"
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          aria-label="Playback speed"
        >
          {SPEEDS.map((s, i) => (
            <option key={s.label} value={i}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}
