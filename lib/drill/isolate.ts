import { newQuickJSWASMModule } from "quickjs-emscripten";
import { Worker } from "node:worker_threads";
import { gate } from "./gate";

/**
 * F26, F35 — where JavaScript somebody else wrote runs on the server.
 *
 * QuickJS compiled to WebAssembly (quickjs-emscripten, MIT): a separate
 * interpreter with its own heap. No `require`, no `process`, no network, no
 * files; nothing goes in but text. Memory and stack are capped.
 *
 * Its own clock only looks up between steps, so one built-in call such as
 * `new Array(2147483647).map(f)`, or a regular expression that backtracks,
 * could hold it for a minute. So each run gets a thread of its own, which is
 * ended when the time is up whatever it is doing. The rest of the server never
 * waits for it, and what one run breaks goes away with its thread. Only a few
 * run at once, since each needs some 50 MB; the rest wait their turn, and after
 * a while are told the server is busy.
 *
 * Cases are short scripts that may `await`. Timers run on a virtual clock: when
 * nothing else is left to do, it jumps to the next timer. A debounce test that
 * "waits" a minute finishes at once, and the same way every time. Each case
 * gets its own context, so one cannot leave state for the next.
 *
 * No `server-only` import: the check script runs this from Node too.
 */
export interface IsolateJob {
  /** Loads before the code: node classes and helpers the scripts call. */
  setup: string;
  code: string;
  /** Each is the body of an async function. What it returns comes back as JSON. */
  scripts: string[];
}

export interface IsolateCase {
  ok: boolean;
  /** JSON when ok, otherwise `Name: message` of what went wrong. */
  value: string;
  logs: string[];
}

export interface IsolateRun {
  /** Why the code didn't load, when it didn't. No case ran then. */
  error: string | null;
  /** Whether the code got through its top level, so a case could start. */
  loaded: boolean;
  logs: string[];
  /** In order. Shorter than `scripts` when the run was ended. */
  cases: IsolateCase[];
  /** `busy`: it never started, which says nothing about the code. */
  ended: "done" | "time" | "crash" | "busy";
}

const MEMORY_BYTES = 32 * 1024 * 1024;
/** About 5,000 calls deep. The thread's own stack is well past it, or Node's would run out first. */
const STACK_BYTES = 1024 * 1024;
const THREAD_STACK_MB = 16;
export const PER_CASE_MS = 1_000;
/** For the whole file: a server action must not be held for a loop per case. */
export const PER_RUN_MS = 4_000;
/** How long past its own limit a run may go before its thread is ended. */
const GRACE_MS = 500;
const START_MS = 5_000;
const AT_ONCE = 4;
/** How long a member waits for a place. */
const WAIT_MS = 8_000;
const enter = gate(AT_ONCE);

type Note = { ready: true } | { logs: string[] } | { failed: string } | { case: IsolateCase } | { done: true } | { crashed: true };

/** The body of a function of (quickjs, job, post). Plain JavaScript: it is handed to the thread as text. */
const CORE = String.raw`
const PRELUDE = ${JSON.stringify(`(() => {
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
    if (logs.length < 100) logs.push(a.map(show).join(" ").slice(0, 500));
    else if (logs.length === 100) logs.push("… more output not shown");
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
})();`)};
const TIMED_OUT = "InternalError: interrupted";
const parse = (json) => { try { return JSON.parse(json); } catch { return undefined; } };
const said = (dumped) => {
  const e = dumped && typeof dumped === "object" ? dumped : { message: String(dumped) };
  return String(e.name || "Error") + ": " + String(e.message || "");
};
const evaluate = (vm, code) => {
  const r = vm.evalCode(code);
  if (r.error) { const error = said(vm.dump(r.error)); r.error.dispose(); return { value: null, error }; }
  const value = vm.dump(r.value);
  r.value.dispose();
  return { value, error: null };
};
const readLogs = (vm) => { const l = parse(String(evaluate(vm, "__logs()").value)); return Array.isArray(l) ? l.map(String) : []; };

/** Starts one script, then alternates promise jobs and timers until it settles. */
const settle = (vm, script, deadline) => {
  const started = evaluate(vm, "__start(async () => { " + script + "\n })");
  if (started.error !== null) return { ok: false, value: started.error };
  for (;;) {
    const jobs = vm.runtime.executePendingJobs();
    if (jobs.error) { const value = said(jobs.error.context.dump(jobs.error)); jobs.error.dispose(); return { ok: false, value }; }
    jobs.dispose();
    const state = evaluate(vm, "JSON.stringify(__state)");
    if (state.error !== null) return { ok: false, value: state.error };
    const s = parse(String(state.value));
    if (s && s.done) return { ok: s.ok, value: s.value };
    if (Date.now() > deadline) return { ok: false, value: TIMED_OUT };
    const ticked = evaluate(vm, "__tick()");
    if (ticked.error !== null) return { ok: false, value: ticked.error };
    if (ticked.value !== true) return { ok: false, value: "Never finished: a promise never settled" };
  }
};

const runtime = quickjs.newRuntime();
runtime.setMemoryLimit(job.memory);
runtime.setMaxStackSize(job.stack);
const runEnds = Date.now() + job.perRun;
try {
  for (let i = 0; i < job.scripts.length && Date.now() < runEnds; i++) {
    const vm = runtime.newContext();
    const deadline = Math.min(runEnds, Date.now() + job.perCase);
    runtime.setInterruptHandler(() => Date.now() > deadline);
    evaluate(vm, PRELUDE);
    const ready = job.setup ? evaluate(vm, job.setup) : { error: null };
    if (ready.error !== null) return post({ failed: ready.error });
    const loaded = evaluate(vm, job.code);
    const topLevel = readLogs(vm);
    if (i === 0) post({ logs: topLevel });
    // The file is the same for every case: if it doesn't load once, it never will.
    if (loaded.error !== null) return post({ failed: loaded.error });
    const settled = settle(vm, job.scripts[i], deadline);
    post({ case: { ...settled, logs: readLogs(vm).slice(topLevel.length) } });
    vm.dispose();
  }
  post({ done: true });
} catch (e) {
  // The interpreter itself gave up, which only a run out of memory or stack does.
  post({ crashed: true });
}
`;

const THREAD = `const { parentPort, workerData: job } = require("node:worker_threads");
const post = (note) => parentPort.postMessage(note);
import("quickjs-emscripten").then((q) => q.newQuickJSWASMModule()).then((quickjs) => { post({ ready: true });\n${CORE}\n});`;

export async function isolate(job: IsolateJob, wait = WAIT_MS): Promise<IsolateRun> {
  const leave = await enter(wait);
  if (!leave) return { ...blank(), ended: "busy" };
  try {
    const full = { ...job, memory: MEMORY_BYTES, stack: STACK_BYTES, perCase: PER_CASE_MS, perRun: PER_RUN_MS };
    return (await inThread(full)) ?? (await inPlace(full));
  } finally {
    leave();
  }
}

type FullJob = IsolateJob & { memory: number; stack: number; perCase: number; perRun: number };

/** Null when there can be no thread, which is about where we are deployed and not about the code. */
function inThread(job: FullJob): Promise<IsolateRun | null> {
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      // No environment: nothing in here has a reason to read one.
      worker = new Worker(THREAD, { eval: true, workerData: job, env: {}, execArgv: [], resourceLimits: { stackSizeMb: THREAD_STACK_MB } });
    } catch {
      return resolve(null);
    }
    const run = blank();
    let ready = false;
    // Slow to start is a machine with too much to do. Running it in place would make that worse.
    let timer = setTimeout(() => finish("busy"), START_MS);
    const finish = (ended: IsolateRun["ended"] | null) => {
      clearTimeout(timer);
      worker.removeAllListeners();
      // A late error from a thread we are ending is nobody's business.
      worker.on("error", () => {});
      void worker.terminate();
      resolve(ended === null ? null : { ...run, ended });
    };
    worker.on("message", (note: Note) => {
      if ("ready" in note) {
        ready = true;
        clearTimeout(timer);
        timer = setTimeout(() => finish("time"), job.perRun + GRACE_MS);
      } else {
        const ended = take(run, note);
        if (ended) finish(ended);
      }
    });
    worker.on("error", () => finish(ready ? "crash" : null));
    worker.on("exit", () => finish(ready ? "crash" : null));
  });
}

/** The same run on this thread, without the guard over built-in calls. */
async function inPlace(job: FullJob): Promise<IsolateRun> {
  console.error("isolate: no thread, running in place");
  const run = blank();
  // This thread's own stack is smaller than the one we ask for above.
  const smaller = { ...job, stack: Math.min(job.stack, 256 * 1024) };
  const quickjs = await newQuickJSWASMModule();
  new Function("quickjs", "job", "post", CORE)(quickjs, smaller, (note: Note) => {
    run.ended = take(run, note) ?? run.ended;
  });
  return run;
}

const blank = (): IsolateRun => ({ error: null, loaded: false, logs: [], cases: [], ended: "crash" });

function take(run: IsolateRun, note: Note): IsolateRun["ended"] | null {
  if ("logs" in note) {
    run.logs = note.logs;
    run.loaded = true;
  } else if ("case" in note) run.cases.push(note.case);
  else if ("failed" in note) {
    run.error = note.failed;
    return "done";
  } else if ("crashed" in note) return "crash";
  else if ("done" in note) return "done";
  return null;
}

/** The engine's own words for hitting a limit, in ours. Null for any other error. */
export function limitReached(error: string): "time" | "stack" | "memory" | null {
  if (/^InternalError: .*interrupted/.test(error)) return "time";
  if (/stack overflow|call stack/i.test(error)) return "stack";
  return /out of memory/i.test(error) ? "memory" : null;
}

export const LIMIT_TEXT = {
  time: "Timed out: check for an infinite loop",
  stack: "Stopped: the recursion went too deep",
  memory: "Stopped: it used too much memory",
} as const;
export const BUSY = "The server is busy, so your code didn't run. Try again in a moment.";

/** Why no case ran at all, or null when some did. */
export function neverLoaded(run: IsolateRun): string | null {
  if (run.ended === "busy") return BUSY;
  return run.error ?? (run.loaded ? null : run.ended === "time" ? LIMIT_TEXT.time : LIMIT_TEXT.memory);
}

/** What to tell a member about case `i` when the run ended before it answered. */
export function unanswered(run: IsolateRun, i: number): string {
  if (i > run.cases.length || run.ended === "done") return "Not run: the earlier cases used up the time limit";
  return run.ended === "time" ? LIMIT_TEXT.time : LIMIT_TEXT.memory;
}
