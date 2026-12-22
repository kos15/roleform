import { shouldInterruptAfterDeadline, type QuickJSContext } from "quickjs-emscripten";
import { oneStatementPerLine, sameJson, type ProblemCaseResult, type ProblemRun } from "@/lib/domain/problems";
import { loadSandbox } from "./sandbox";

/**
 * F35 — runs a practice submission in the F26 QuickJS sandbox.
 *
 * `sandbox.ts` calls one pure function with JSON arguments. Practice problems
 * also need promises, timers and stateful objects, so here a test is a short
 * script that may `await`. Timers run on a virtual clock: when nothing else is
 * left to do, the clock jumps to the next timer. A debounce test that "waits"
 * a minute finishes at once, and the same way every time.
 *
 * Each case gets its own context, so one case cannot leave state for the next.
 */

export interface ProblemScript {
  name: string;
  /** The body of an async function. Whatever it returns is compared as JSON. */
  run: string;
  expected: unknown;
  /** How the call reads to a member; the script itself when left out. */
  shown?: string;
}

const MEMORY_BYTES = 32 * 1024 * 1024;
const STACK_BYTES = 512 * 1024;
const PER_CASE_MS = 1_000;
/** For the whole file: a server action must not be held for a loop per case. */
const PER_RUN_MS = 4_000;
const MAX_SHOWN = 300;
const MAX_LOG_CHARS = 500;
const MAX_LOGS = 100;

const PRELUDE = `(() => {
  const EPOCH = 1767225600000;
  let now = 0, seq = 0;
  const timers = new Map();
  const add = (fn, ms, args, every) => {
    const delay = Math.max(0, Number(ms) || 0);
    timers.set(++seq, { at: now + delay, fn, args, every: every ? Math.max(1, delay) : 0 });
    return seq;
  };
  globalThis.setTimeout = (fn, ms, ...args) => add(fn, ms, args, false);
  globalThis.setInterval = (fn, ms, ...args) => add(fn, ms, args, true);
  globalThis.clearTimeout = globalThis.clearInterval = (id) => { timers.delete(id); };
  globalThis.queueMicrotask = (fn) => { Promise.resolve().then(fn); };
  globalThis.wait = (ms) => new Promise((r) => setTimeout(r, ms));
  globalThis.performance = { now: () => now };
  Date.now = () => EPOCH + now;
  globalThis.__tick = () => {
    let id = 0, next = null;
    for (const [k, t] of timers) if (!next || t.at < next.at) { id = k; next = t; }
    if (!next) return false;
    now = next.at;
    if (next.every) next.at += next.every; else timers.delete(id);
    next.fn(...next.args);
    return true;
  };
  const logs = [];
  const show = (v) => {
    if (typeof v === "string") return v;
    if (typeof v === "function") return "[Function " + (v.name || "anonymous") + "]";
    if (v instanceof Error) return v.name + ": " + v.message;
    try { const s = JSON.stringify(v); return s === undefined ? String(v) : s; } catch { return String(v); }
  };
  const log = (...a) => {
    if (logs.length < ${MAX_LOGS}) logs.push(a.map(show).join(" ").slice(0, ${MAX_LOG_CHARS}));
    else if (logs.length === ${MAX_LOGS}) logs.push("… more output not shown");
  };
  globalThis.console = { log, info: log, warn: log, error: log, debug: log };
  globalThis.__logs = () => JSON.stringify(logs);
  globalThis.__start = (body) => {
    const s = globalThis.__state = { done: false, ok: false, value: "null" };
    const settle = (ok, value) => { s.done = true; s.ok = ok; s.value = value; };
    body().then(
      (v) => { try { settle(true, JSON.stringify(v === undefined ? null : v)); } catch (e) { settle(false, show(e)); } },
      (e) => settle(false, show(e)),
    );
  };
})();`;

export async function runScripts(code: string, scripts: ProblemScript[]): Promise<ProblemRun> {
  const quickjs = await loadSandbox();
  const runtime = quickjs.newRuntime();
  runtime.setMemoryLimit(MEMORY_BYTES);
  runtime.setMaxStackSize(STACK_BYTES);
  const runEnds = Date.now() + PER_RUN_MS;
  const results: ProblemCaseResult[] = [];
  let logs: string[] = [];

  try {
    for (const script of scripts) {
      const vm = runtime.newContext();
      try {
        const deadline = Math.min(runEnds, Date.now() + PER_CASE_MS);
        runtime.setInterruptHandler(shouldInterruptAfterDeadline(deadline));
        evaluate(vm, PRELUDE);

        const loaded = evaluate(vm, code);
        const topLevel = readLogs(vm);
        if (results.length === 0) logs = topLevel;
        // The file is the same for every case: if it doesn't load once, it never will.
        if (loaded.error !== null) return failedToLoad(scripts, logs, loaded.error);

        const settled = settle(vm, script, deadline);
        results.push({
          name: script.name,
          input: clip(script.shown ?? oneStatementPerLine(script.run)),
          expected: clip(JSON.stringify(script.expected)),
          actual: clip(settled.value),
          passed: settled.ok && sameJson(parse(settled.value), script.expected),
          logs: readLogs(vm).slice(topLevel.length),
        });
      } finally {
        vm.dispose();
      }
    }
  } finally {
    runtime.dispose();
  }
  return { results, passed: results.filter((r) => r.passed).length, total: scripts.length, logs, error: null };
}

/** Starts one script, then alternates promise jobs and timers until it settles. */
function settle(vm: QuickJSContext, script: ProblemScript, deadline: number): { ok: boolean; value: string } {
  const started = evaluate(vm, `__start(async () => { ${script.run}\n })`);
  if (started.error !== null) return { ok: false, value: started.error };
  for (;;) {
    const jobs = vm.runtime.executePendingJobs();
    if (jobs.error) {
      const message = errorText(jobs.error.context.dump(jobs.error));
      jobs.error.dispose();
      return { ok: false, value: message };
    }
    jobs.dispose();
    const state = evaluate(vm, "JSON.stringify(__state)");
    if (state.error !== null) return { ok: false, value: state.error };
    const s = parse(String(state.value)) as { done: boolean; ok: boolean; value: string } | null;
    if (s?.done) return { ok: s.ok, value: !s.ok && /^InternalError: interrupted/.test(s.value) ? TIMED_OUT : s.value };
    if (Date.now() > deadline) return { ok: false, value: TIMED_OUT };
    const ticked = evaluate(vm, "__tick()");
    if (ticked.error !== null) return { ok: false, value: ticked.error };
    if (ticked.value !== true) return { ok: false, value: "Never finished: a promise never settled" };
  }
}

function evaluate(vm: QuickJSContext, code: string): { value: unknown; error: string | null } {
  const r = vm.evalCode(code);
  if (r.error) {
    const error = errorText(vm.dump(r.error));
    r.error.dispose();
    return { value: null, error };
  }
  const value: unknown = vm.dump(r.value);
  r.value.dispose();
  return { value, error: null };
}

function failedToLoad(scripts: ProblemScript[], logs: string[], error: string): ProblemRun {
  return { results: [], passed: 0, total: scripts.length, logs, error };
}

function readLogs(vm: QuickJSContext): string[] {
  const parsed = parse(String(evaluate(vm, "__logs()").value));
  return Array.isArray(parsed) ? parsed.map(String) : [];
}

function parse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

function clip(s: string): string {
  return s.length > MAX_SHOWN ? `${s.slice(0, MAX_SHOWN - 1)}…` : s;
}

const TIMED_OUT = "Timed out: check for an infinite loop";

function errorText(dumped: unknown): string {
  const e = (dumped && typeof dumped === "object" ? dumped : { message: String(dumped) }) as { name?: string; message?: string };
  if (/interrupted/i.test(e.message ?? "")) return TIMED_OUT;
  return clip(`${e.name ?? "Error"}: ${e.message ?? ""}`);
}
