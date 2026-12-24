import { judgeResult } from "@/lib/domain/problem-signature";
import type { ProblemCaseResult, ProblemRun } from "@/lib/domain/problems";
import type { Judge } from "@/lib/drill/judge";
import { CPP_FLAGS, CPP_LINK_FLAGS } from "@/lib/drill/harness/cpp";
import { isMemberFile, programFiles, type BrowserLanguage } from "@/lib/drill/harness/program";
import { programInput, readProgram, type ProgramCase } from "@/lib/drill/harness/protocol";
import { RUNTIMES } from "@/lib/shared/runtimes";

/**
 * F36 — runs whole programs in the member's browser, in Web Workers.
 *
 * Java and C++ compile in one worker and run in another, so a program that
 * never stops costs only its own worker, not a 25 MB compiler. No React here:
 * `code-runner.ts` is the hook, and tests drive this with a fake worker.
 */
export type EngineLanguage = BrowserLanguage | "javascript";

export interface RunProgress {
  phase: "loading" | "compiling" | "running";
  /** One line for the page: what is happening now. */
  line: string;
}

/** `late`: it was ended because its time was up. `refused`: the compiler turned the code down. Any other error is not about the code. */
export type Executed = { stdout: string; trap: string | null } | { error: string; late?: true; refused?: true };

export interface RunEngine {
  execute(language: EngineLanguage, files: Record<string, string>, stdin: string, o: { budgetMs: number; onProgress?: (p: RunProgress) => void }): Promise<Executed>;
  dispose(): void;
}

export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  terminate(): void;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

const WORKER: Record<EngineLanguage | "program", string> = {
  javascript: "/workers/js-trace.js",
  python: "/workers/py-runner.js",
  java: "/workers/java.js",
  cpp: "/workers/cpp.js",
  program: "/workers/wasm-run.js",
};
export const ENGINE_NAME: Record<EngineLanguage, string> = { javascript: "JavaScript", python: "Python", java: "Java", cpp: "C++" };
/** The first download can be 25 MB on a slow line. Nothing of the member's runs in this time. */
const LOAD_MS = 180_000;
const COMPILE_MS = 60_000;

interface Reply {
  id: number;
  progress?: { phase: RunProgress["phase"]; done?: number; total?: number };
  wasm?: ArrayBuffer;
  problems?: { file: string; line: number; message: string }[];
  error?: string;
  stdout?: string;
  trap?: string | null;
}

export function createRunEngine(spawn: (url: string) => WorkerLike = (url) => new Worker(url)): RunEngine {
  const workers = new Map<string, WorkerLike>();
  let seq = 0;
  let last: { key: string; wasm: ArrayBuffer } | null = null;
  let disposed = false;
  /** Answers the open question, if there is one, when the page is left. */
  let giveUp = () => {};

  const drop = (url: string) => {
    workers.get(url)?.terminate();
    workers.delete(url);
  };

  /** One question to one worker. `budget` is asked again at every progress note, so loading has its own clock. */
  function ask(url: string, message: object, budget: (phase: RunProgress["phase"] | null) => number, onProgress: (p: NonNullable<Reply["progress"]>) => void, transfer?: Transferable[]): Promise<Reply | { late: number }> {
    const worker = workers.get(url) ?? spawn(url);
    workers.set(url, worker);
    const id = ++seq;
    return new Promise((resolve) => {
      let timer: ReturnType<typeof setTimeout>;
      const wait = (ms: number) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          drop(url);
          resolve({ late: ms });
        }, ms);
      };
      let phase: RunProgress["phase"] | null = null;
      wait(budget(null));
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (data.id !== id) return;
        if (data.progress) {
          if (data.progress.phase !== phase) wait(budget((phase = data.progress.phase)));
          return onProgress(data.progress);
        }
        clearTimeout(timer);
        resolve(data);
      };
      giveUp = () => {
        clearTimeout(timer);
        resolve({ id, error: "Stopped." });
      };
      worker.onerror = () => {
        clearTimeout(timer);
        drop(url);
        resolve({ id, error: "This browser stopped the code runner. Reload the page and try again." });
      };
      worker.postMessage({ id, ...message }, transfer);
    });
  }

  const start: RunEngine["execute"] = async (language, files, stdin, { budgetMs, onProgress }) => {
    const name = ENGINE_NAME[language];
    const say = (p: NonNullable<Reply["progress"]>) => onProgress?.({ phase: p.phase, line: progressLine(language, p) });
    const tooLong = { error: `Stopped after ${Math.round(budgetMs / 1000)} s: check for an infinite loop.`, late: true as const };

    if (language === "javascript" || language === "python") {
      const program = files["main.py"] ?? files["main.js"];
      // Its worker can say nothing until its first download ends.
      if (language === "python" && !workers.has(WORKER.python)) say({ phase: "loading" });
      const r = await ask(WORKER[language], { program, stdin }, (phase) => (language === "python" && phase !== "running" ? LOAD_MS : budgetMs), say);
      if ("late" in r) return r.late === LOAD_MS ? { error: `${name} took too long to load. Check your connection and try again.` } : tooLong;
      if (r.error !== undefined) return { error: r.error };
      return { stdout: r.stdout ?? "", trap: r.trap ?? null };
    }

    const key = JSON.stringify([language, files]);
    if (last?.key !== key) {
      const args = language === "cpp" ? [...CPP_FLAGS, ...CPP_LINK_FLAGS] : [];
      const r = await ask(WORKER[language], { files, args }, (phase) => (phase === "compiling" ? COMPILE_MS : LOAD_MS), say);
      if ("late" in r) return { error: r.late === LOAD_MS ? `The ${name} compiler took too long to load. Check your connection and try again.` : `The ${name} compiler took too long. Try again.` };
      if (r.problems) return { error: compileError(r.problems), refused: true };
      if (r.error !== undefined || !r.wasm) return { error: r.error ?? `The ${name} compiler gave nothing back. Try again.` };
      last = { key, wasm: r.wasm };
    }
    if (disposed) return { error: "Stopped." };
    say({ phase: "running" });
    // The bytes are copied, not moved: the next run may need them again.
    const r = await ask(WORKER.program, { kind: language === "java" ? "teavm" : "wasi", wasm: last!.wasm, stdin }, () => budgetMs, () => {});
    // A Java thread can outlive `main`, and would slow down whatever runs next.
    if (language === "java") drop(WORKER.program);
    if ("late" in r) return tooLong;
    if (r.error !== undefined) return { error: r.error };
    return { stdout: r.stdout ?? "", trap: r.trap ?? null };
  };

  // One at a time: a worker answers one question, and two programs at once would share the clock.
  let queue: Promise<unknown> = Promise.resolve();
  const execute: RunEngine["execute"] = (...asked) => {
    const mine = queue.then(() => (disposed ? { error: "Stopped." } : start(...asked)));
    queue = mine.catch(() => {});
    return mine;
  };

  return {
    execute,
    dispose() {
      disposed = true;
      for (const url of [...workers.keys()]) drop(url);
      giveUp();
    },
  };
}

function progressLine(language: EngineLanguage, p: NonNullable<Reply["progress"]>): string {
  const name = ENGINE_NAME[language];
  if (p.phase === "compiling") return `Compiling your ${name}`;
  if (p.phase === "running" || language === "javascript") return "Running";
  const { megabytes } = RUNTIMES[language];
  // The loader counts unpacked bytes, so its share is applied to what is really downloaded.
  const done = p.total ? `${Math.round((p.done! / p.total) * megabytes)} of ` : "";
  return `Getting ${name}: ${done}about ${megabytes} MB, then it's ready for this visit`;
}

function compileError(problems: { file: string; line: number; message: string }[]): string {
  const theirs = problems.filter((p) => isMemberFile(p.file) && p.line > 0);
  if (theirs.length > 0) return theirs.slice(0, 5).map((p) => `Line ${p.line}: ${p.message}`).join("\n");
  const first = problems[0]?.message ?? "it gave no reason";
  return `The tests couldn't call your code: ${first}\nKeep the names from the starter.`;
}

/** Engines word the same mistake differently; a member reads one sentence. */
export function trapMessage(trap: string): string {
  // Java's compiler builds a broken module for a method whose loop can never end.
  const endless = /function #\d+:"(?:\w+::)?(\w+)" failed: expected \d+ elements on the stack/.exec(trap);
  if (endless) return `Stopped: a loop in ${endless[1]} has no way out. Give it a condition that ends it, a break or a return.`;
  if (/call stack|recursion|stack overflow/i.test(trap)) return "Stopped: the recursion went too deep";
  if (/bad_alloc|out of memory|allocation failed/i.test(trap)) return "Stopped: it used too much memory";
  const thrown = /(\w+) was thrown/.exec(trap)?.[1];
  // C++ gives a type's inner name, St16invalid_argument, and its own library the plain one.
  if (thrown) return /out_of_range/.test(thrown) ? "Stopped: an index or key was out of range" : `Stopped: it threw ${/^(?:St\d+)?([a-z_]{4,})$/.exec(thrown)?.[1] ?? "an exception"}`;
  if (/null/i.test(trap)) return "Stopped: it used something that is null";
  if (/array|index/i.test(trap)) return "Stopped: an index was outside the array";
  if (/unreachable|exit 1?34|abort/i.test(trap)) return "Stopped: an index past the end, reading from something empty, or a missing return";
  if (/memory|bounds/i.test(trap)) return "Stopped: it read or wrote outside its memory";
  return `Stopped: ${trap}`;
}

const RUN_MS = 10_000;
const NO_CATCH = "C++ here can't catch an exception, so the tests can't judge this code. To run them, check for the bad case with an if.";
const MAX_SHOWN = 300;
const clip = (s: string): string => (s.length > MAX_SHOWN ? `${s.slice(0, MAX_SHOWN - 1)}…` : s);

/** Runs the first `count` cases and judges each one here, with the same rule the server uses. */
export async function runCases(engine: RunEngine, language: BrowserLanguage, code: string, judge: Judge, count: number, onProgress?: (p: RunProgress) => void): Promise<ProblemRun> {
  const cases = judge.cases.slice(0, count);
  const files = programFiles(language, judge.signature, code, judge.resultFrom);
  const found = new Map<number, ProgramCase>();
  const passes = (i: number, r: ProgramCase) => r.ok && judgeResult(judge.match, cases[i].args, parse(r.value), cases[i].expected);
  const failed = (error: string): ProblemRun => ({ results: [], passed: 0, total: cases.length, logs: [], error });

  // A crash ends the program, so the rest of the cases get a fresh start of the same one, on what is left of the same clock.
  let left = RUN_MS;
  let started = 0;
  const watch = (p: RunProgress) => {
    if (p.phase === "running") started = Date.now();
    onProgress?.(p);
  };
  for (let from = 0; from < cases.length && left > 0; ) {
    const ran = await engine.execute(language, files, programInput(cases.map((c) => c.args), from), { budgetMs: left, onProgress: watch });
    // What earlier cases said still stands.
    if ("error" in ran && ran.late && found.size > 0) break;
    if ("error" in ran && ran.late) return failed(`Stopped after ${RUN_MS / 1000} s: check for an infinite loop.`);
    if ("error" in ran) return { ...failed(ran.error), ...(ran.refused ? {} : { neverRan: true }) };
    left -= started ? Date.now() - started : 0;
    const out = readProgram(ran.stdout);
    if (out.unloaded !== null) return failed(out.unloaded);
    out.cases.forEach((c, i) => found.set(i, c));
    if (out.done) break;
    // The C++ runtime here ends at a throw. Code that meant to catch it can't be tested, unless a case has already shown it wrong.
    if (language === "cpp" && / was thrown/.test(ran.trap ?? "") && /\bcatch\s*\(/.test(code) && [...found].every(([i, r]) => passes(i, r))) {
      return { ...failed(NO_CATCH), neverRan: true };
    }
    if (out.open === null) return failed(trapMessage(ran.trap ?? "the program ended early"));
    found.set(out.open, { ok: false, value: trapMessage(ran.trap ?? "the program ended early"), logs: out.openLogs });
    // Never backwards: what it printed could name any case.
    from = Math.max(from, out.open) + 1;
  }

  const results: ProblemCaseResult[] = cases.map((c, i) => {
    const r = found.get(i) ?? { ok: false, value: `Not finished: the run reached its ${RUN_MS / 1000} s limit`, logs: [] };
    return {
      name: `Case ${i + 1}`,
      input: clip(c.shown),
      expected: clip(JSON.stringify(c.expected)),
      actual: clip(r.value),
      passed: passes(i, r),
      logs: r.logs,
    };
  });
  return { results, passed: results.filter((r) => r.passed).length, total: cases.length, logs: [], error: null };
}

function parse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}
