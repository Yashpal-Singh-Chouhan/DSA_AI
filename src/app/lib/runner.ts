/**
 * Runs the student's code against a problem's tests inside the browser, in a Web Worker,
 * so it never touches the server. Python runs on Pyodide (loaded from a CDN on first use);
 * JavaScript runs natively. An infinite loop is handled by terminating the worker.
 */
import type { ProblemTest, TestOutcome } from "../types";

const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
const TEST_TIMEOUT_MS = 4000;
const LOAD_TIMEOUT_MS = 60000;

export type RunLanguage = "python" | "javascript";

export function runnableLanguage(language: string | undefined): RunLanguage | null {
  const l = (language ?? "").trim().toLowerCase();
  if (l === "py" || l.startsWith("python")) return "python";
  if (l === "js" || l.startsWith("javascript") || l === "node" || l === "node.js") return "javascript";
  return null;
}

const PY_HARNESS = `
import json, sys, io, traceback
_d = json.loads(__payload)
_fn_name = _d["fn"]
_snake = "".join("_" + c.lower() if c.isupper() else c for c in _fn_name)
_buf = io.StringIO()
_old = sys.stdout
sys.stdout = _buf
_out = {}

def _where(e):
    frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == "solution.py"]
    return f" (line {frames[-1].lineno})" if frames else ""

try:
    _ns = globals().get("__solution_ns")
    if _ns is None or _d.get("reload"):
        _ns = {"__name__": "__main__"}
        exec(compile(_d["code"], "solution.py", "exec"), _ns)
        globals()["__solution_ns"] = _ns
    _fn = _ns.get(_fn_name) or _ns.get(_snake)
    if _fn is None and "Solution" in _ns:
        _o = _ns["Solution"]()
        _fn = getattr(_o, _fn_name, None) or getattr(_o, _snake, None)
    if _fn is None:
        raise NameError(f"Couldn't find a function named {_fn_name}")
    _v = _fn(*json.loads(_d["args"]))
    _out = {"ok": True, "value": json.dumps(_v)}
except BaseException as _e:
    _out = {"ok": False, "error": f"{type(_e).__name__}: {_e}{_where(_e)}"}
finally:
    sys.stdout = _old
_out["stdout"] = _buf.getvalue()[-600:]
json.dumps(_out)
`;

const WORKER_SRC = `
let py = null;
async function pyodide() {
  if (!py) {
    importScripts(${JSON.stringify(PYODIDE)} + "pyodide.js");
    py = loadPyodide({ indexURL: ${JSON.stringify(PYODIDE)} });
  }
  return py;
}
let jsFn = null;
function runJs(code, fn, args, reload) {
  const logs = [];
  const fmt = (x) => (typeof x === "string" ? x : JSON.stringify(x));
  const con = { log: (...a) => logs.push(a.map(fmt).join(" ")) };
  con.error = con.warn = con.info = con.log;
  try {
    if (!jsFn || reload) {
      const factory = new Function("console",
        code + "\\n;return (typeof " + fn + " !== 'undefined') ? " + fn +
        " : (typeof Solution !== 'undefined' ? (() => { const o = new Solution(); return o." + fn + ".bind(o); })() : undefined);");
      jsFn = factory(con);
      if (typeof jsFn !== "function") throw new Error("Couldn't find a function named " + fn);
    }
    const v = jsFn(...JSON.parse(args));
    return { ok: true, value: JSON.stringify(v === undefined ? null : v), stdout: logs.join("\\n").slice(-600) };
  } catch (e) {
    return { ok: false, error: (e && e.name ? e.name + ": " : "") + (e && e.message ? e.message : String(e)), stdout: logs.join("\\n").slice(-600) };
  }
}
self.onmessage = async (e) => {
  const { id, type, language, code, fn, args, reload } = e.data;
  try {
    if (type === "warmup") {
      if (language === "python") await pyodide();
      return postMessage({ id, ok: true });
    }
    if (language === "python") {
      const p = await pyodide();
      p.globals.set("__payload", JSON.stringify({ code, fn, args, reload }));
      return postMessage({ id, ...JSON.parse(p.runPython(${JSON.stringify(PY_HARNESS)})) });
    }
    postMessage({ id, ...runJs(code, fn, args, reload) });
  } catch (err) {
    postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};
`;

type Reply = { id: number; ok: boolean; value?: string; error?: string; stdout?: string };

let worker: Worker | null = null;
let seq = 0;

function getWorker(): Worker {
  if (!worker) {
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" }));
    worker = new Worker(url);
    URL.revokeObjectURL(url);
  }
  return worker;
}

function call(msg: Record<string, unknown>, timeoutMs: number): Promise<Reply | "timeout"> {
  const w = getWorker();
  const id = ++seq;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      w.removeEventListener("message", onMessage);
      w.terminate(); // the only way to stop an infinite loop
      if (worker === w) worker = null;
      resolve("timeout");
    }, timeoutMs);
    function onMessage(e: MessageEvent<Reply>) {
      if (e.data.id !== id) return;
      clearTimeout(timer);
      w.removeEventListener("message", onMessage);
      resolve(e.data);
    }
    w.addEventListener("message", onMessage);
    w.postMessage({ id, ...msg });
  });
}

/** Deep equality on parsed JSON, tolerant of float rounding. */
export function sameOutput(expected: string, actual: string | undefined): boolean {
  if (actual === undefined) return false;
  let a: unknown, b: unknown;
  try {
    a = JSON.parse(expected);
    b = JSON.parse(actual);
  } catch {
    return expected.trim() === actual.trim();
  }
  const eq = (x: unknown, y: unknown): boolean => {
    if (typeof x === "number" && typeof y === "number") return Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(x));
    if (Array.isArray(x) && Array.isArray(y)) return x.length === y.length && x.every((v, i) => eq(v, y[i]));
    if (x && y && typeof x === "object" && typeof y === "object") {
      const kx = Object.keys(x), ky = Object.keys(y);
      return kx.length === ky.length && kx.every((k) => eq((x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k]));
    }
    return x === y;
  };
  return eq(a, b);
}

export async function runTests(
  language: RunLanguage,
  code: string,
  fn: string,
  tests: ProblemTest[],
  onProgress?: (done: number) => void
): Promise<TestOutcome[]> {
  if (!/^[A-Za-z_$][\w$]*$/.test(fn)) throw new Error("This problem has an invalid function name.");
  const warm = await call({ type: "warmup", language }, LOAD_TIMEOUT_MS);
  if (warm === "timeout" || !warm.ok) throw new Error("Couldn't load the code runner. Check your connection and retry.");

  const out: TestOutcome[] = [];
  let stopped = false;
  for (let i = 0; i < tests.length; i++) {
    const t = tests[i];
    if (stopped) {
      out.push({ ...t, status: "skipped" });
      continue;
    }
    const r = await call({ type: "run", language, code, fn, args: t.args, reload: i === 0 }, TEST_TIMEOUT_MS);
    if (r === "timeout") {
      out.push({ ...t, status: "timeout", error: `Time limit exceeded (${TEST_TIMEOUT_MS / 1000}s). Infinite loop, or too slow?` });
      stopped = true;
    } else if (!r.ok) {
      out.push({ ...t, status: "error", error: r.error, stdout: r.stdout });
      if (r.error?.startsWith("Couldn't find") || r.error?.startsWith("SyntaxError")) stopped = true;
    } else {
      out.push({ ...t, status: sameOutput(t.expected, r.value) ? "pass" : "fail", actual: r.value, stdout: r.stdout });
    }
    onProgress?.(i + 1);
  }
  return out;
}

/** A plain-text report of the run, for the AI reviewer. */
export function testReport(results: TestOutcome[]): string {
  return results
    .map((r, i) => {
      const head = `Test ${i + 1} [${r.status.toUpperCase()}] args=${r.args} expected=${r.expected}`;
      if (r.status === "pass") return head;
      return `${head}${r.actual !== undefined ? ` got=${r.actual}` : ""}${r.error ? ` error=${r.error}` : ""}`;
    })
    .join("\n");
}
