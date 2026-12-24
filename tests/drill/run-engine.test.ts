/**
 * F36 — the browser's run engine, driven with fake workers: what a crash, an
 * endless loop, a compile error and a second run each do.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRunEngine, runCases, trapMessage, type RunProgress, type WorkerLike } from "@/components/run-engine";
import type { Judge } from "@/lib/drill/judge";
import { MARK } from "@/lib/drill/harness/protocol";

const judge: Judge = {
  signature: { kind: "function", name: "twice", params: [{ name: "n", type: "int" }], returns: "int" },
  resultFrom: "return",
  match: "exact",
  cases: [1, 2, 3].map((n) => ({ args: [n], expected: n * 2, shown: `n = ${n}` })),
};
const lines = (...l: string[]) => l.map((x) => (x.startsWith("!") ? x.slice(1) : MARK + x)).join("\n") + "\n";

type Message = { id: number; files?: Record<string, string>; stdin?: string; kind?: string; program?: string };
type Answer = (m: Message) => object[];

/** Workers by file name; each answers with a list of messages. No answer means it never replies. */
function fakes(answers: Record<string, Answer>) {
  const asked: Record<string, Message[]> = {};
  const ended: string[] = [];
  const spawn = (url: string): WorkerLike => {
    const name = url.split("/").pop()!.replace(".js", "");
    const w: WorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage(m) {
        const message = m as Message;
        (asked[name] ??= []).push(message);
        for (const reply of answers[name]?.(message) ?? []) queueMicrotask(() => w.onmessage?.({ data: { id: message.id, ...reply } } as MessageEvent));
      },
      terminate: () => ended.push(name),
    };
    return w;
  };
  return { engine: createRunEngine(spawn), asked, ended };
}
const compiled: Answer = () => [{ progress: { phase: "loading" } }, { progress: { phase: "compiling" } }, { wasm: new ArrayBuffer(8) }];

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("run engine", () => {
  it("gives every restart what is left of one time limit, and says which cases it never reached", async () => {
    const f = fakes({ cpp: compiled, "wasm-run": (m) => (vi.advanceTimersByTime(6_000), [{ stdout: lines(`S${JSON.parse(m.stdin!).from}`), trap: "bad_alloc was thrown unreachable" }]) });
    const run = await runCases(f.engine, "cpp", "class Solution {};", judge, 3);
    expect(run.results.map((r) => r.actual)).toEqual(["Stopped: it used too much memory", "Not finished: the run reached its 10 s limit", "Not finished: the run reached its 10 s limit"]);
  });
  it("never goes back to an earlier case, whatever the program printed", async () => {
    let starts = 0;
    const f = fakes({ cpp: compiled, "wasm-run": () => (starts++, [{ stdout: lines("S-1"), trap: "unreachable" }]) });
    await runCases(f.engine, "cpp", "class Solution {};", judge, 3);
    expect(starts).toBe(3);
  });
  it("takes one program at a time, in the order asked", async () => {
    const answers: (() => void)[] = [];
    const seen: string[] = [];
    const engine = createRunEngine(() => {
      const w: WorkerLike = { onmessage: null, onerror: null, terminate: () => {}, postMessage: (m) => {
        const { id, stdin } = m as Message;
        seen.push(stdin!);
        answers.push(() => w.onmessage?.({ data: { id, stdout: stdin } } as MessageEvent));
      } };
      return w;
    });
    const both = ["a", "b"].map((s) => engine.execute("javascript", { "main.js": "" }, s, { budgetMs: 1_000 }));
    await vi.advanceTimersByTimeAsync(10);
    expect(seen).toEqual(["a"]);
    answers[0]();
    await vi.advanceTimersByTimeAsync(10);
    answers[1]();
    expect((await Promise.all(both)).map((r) => "stdout" in r && r.stdout)).toEqual(["a", "b"]);
  });
  it("ends the program's worker after a Java run, in case a thread of it is still going", async () => {
    const f = fakes({ java: compiled, "wasm-run": () => [{ stdout: lines("S0", "R2", "S1", "R4", "S2", "R6", "D"), trap: null }] });
    expect((await runCases(f.engine, "java", "class Solution {}", judge, 3)).passed).toBe(3);
    expect(f.ended).toEqual(["wasm-run"]);
  });
  it("judges each case, and starts again after a crash, from the next case, without compiling again", async () => {
    let starts = 0;
    const f = fakes({
      java: compiled,
      "wasm-run": () => [starts++ === 0 ? { stdout: lines("S0", "!hello", "R2", "S1", "!before"), trap: "array element access out of bounds" } : { stdout: lines("S2", "R6", "D"), trap: null }],
    });
    const run = await runCases(f.engine, "java", "class Solution {}", judge, 3);
    expect(run.results.map((r) => r.passed)).toEqual([true, false, true]);
    expect(run.results.map((r) => r.logs)).toEqual([["hello"], ["before"], []]);
    expect(run.results[1].actual).toBe("Stopped: an index was outside the array");
    expect([run.passed, run.total, run.error]).toEqual([2, 3, null]);
    expect(f.asked.java).toHaveLength(1);
    expect(f.asked["wasm-run"].map((m) => JSON.parse(m.stdin!).from)).toEqual([0, 2]);
  });

  it("a crash on the last case loses nothing and does not start a fourth time", async () => {
    let starts = 0;
    const f = fakes({ cpp: compiled, "wasm-run": () => (starts++, [{ stdout: lines("S0", "R2", "S1", "R4", "S2"), trap: "unreachable" }]) });
    const run = await runCases(f.engine, "cpp", "class Solution {};", judge, 3);
    expect(run.results.map((r) => r.passed)).toEqual([true, true, false]);
    expect(starts).toBe(1);
  });

  it("a crash before any case is an error for the whole run, once", async () => {
    let starts = 0;
    const f = fakes({ cpp: compiled, "wasm-run": () => (starts++, [{ stdout: "", trap: "unreachable" }]) });
    const run = await runCases(f.engine, "cpp", "x", judge, 3);
    expect(run.error).toMatch(/^Stopped: /);
    expect([run.results.length, starts]).toEqual([0, 1]);
  });

  it("says whether a failed run is about the code, or never reached it", async () => {
    const run = async (answers: Record<string, Answer>) => (vi.useRealTimers(), runCases(fakes(answers).engine, "cpp", "x", judge, 3));
    expect(await run({ cpp: () => [{ error: "The C++ compiler couldn't load." }] })).toMatchObject({ error: "The C++ compiler couldn't load.", neverRan: true });
    expect(await run({ cpp: compiled, "wasm-run": () => [{ error: "This browser can't start it." }] })).toMatchObject({ neverRan: true });
    const refused = await run({ cpp: () => [{ problems: [{ file: "solution.cpp", line: 3, message: "expected ';'" }] }] });
    expect(refused.error).toBe("Line 3: expected ';'");
    expect(refused.neverRan).toBeUndefined();
    expect((await run({ cpp: compiled, "wasm-run": () => [{ stdout: "", trap: "unreachable" }] })).neverRan).toBeUndefined();
  });
  it("gives a Python that never answers the time a download takes, and blames the connection", async () => {
    const running = runCases(fakes({ "py-runner": () => [] }).engine, "python", "x", judge, 3);
    await vi.advanceTimersByTimeAsync(180_000);
    expect(await running).toMatchObject({ error: "Python took too long to load. Check your connection and try again.", neverRan: true });
  });
  it("still stops a Python program 10 s after it starts", async () => {
    const running = runCases(fakes({ "py-runner": () => [{ progress: { phase: "running" } }] }).engine, "python", "x", judge, 3);
    await vi.advanceTimersByTimeAsync(10_000);
    const run = await running;
    expect(run.error).toBe("Stopped after 10 s: check for an infinite loop.");
    expect(run.neverRan).toBeUndefined();
  });
  it("answers at once when the page is left mid-run, and says nothing about the code", async () => {
    const f = fakes({ cpp: compiled, "wasm-run": () => [] });
    const running = runCases(f.engine, "cpp", "x", judge, 3);
    await vi.advanceTimersByTimeAsync(10);
    f.engine.dispose();
    expect(await running).toMatchObject({ error: "Stopped.", neverRan: true });
  });
  it("counts a C++ throw against its case, unless the code meant to catch it, which nothing here can", async () => {
    const thrown: Answer = (m) => [JSON.parse(m.stdin!).from === 0 ? { stdout: lines("S0"), trap: "St16invalid_argument was thrown unreachable" } : { stdout: lines("S1", "R4", "S2", "R6", "D"), trap: null }];
    const run = await runCases(fakes({ cpp: compiled, "wasm-run": thrown }).engine, "cpp", "throw invalid_argument(\"no\");", judge, 3);
    expect(run.results[0].actual).toBe("Stopped: it threw invalid_argument");
    expect(run.passed).toBe(2);
    const caught = await runCases(fakes({ cpp: compiled, "wasm-run": thrown }).engine, "cpp", "try { f(); } catch (...) {}", judge, 3);
    expect(caught).toMatchObject({ results: [], neverRan: true });
    expect(caught.error).toMatch(/can't catch/);
  });
  it("isn't fooled by the word try, and lets no catch hide a wrong answer", async () => {
    const thrown = (first: string): Answer => (m) => [JSON.parse(m.stdin!).from === 0 ? { stdout: lines("S0", first, "S1"), trap: "St12out_of_range was thrown unreachable" } : { stdout: lines("S2", "R6", "D"), trap: null }];
    const run = (first: string, code: string) => runCases(fakes({ cpp: compiled, "wasm-run": thrown(first) }).engine, "cpp", code, judge, 3);
    expect(await run("R2", "// try each pair, then catch up")).toMatchObject({ passed: 2, total: 3, error: null });
    expect(await run("R2", "try { f(); } catch(...) {}")).toMatchObject({ neverRan: true });
    expect(await run("R99", "try { f(); } catch (...) {}")).toMatchObject({ passed: 1, total: 3, error: null });
  });
  it("says Python is loading before its worker can", async () => {
    const seen: RunProgress[] = [];
    const engine = fakes({ "py-runner": () => [{ progress: { phase: "running" } }, { stdout: lines("S0", "R2", "S1", "R4", "S2", "R6", "D"), trap: null }] }).engine;
    await runCases(engine, "python", "x", judge, 3, (p) => seen.push(p));
    await runCases(engine, "python", "x", judge, 3, (p) => seen.push(p));
    expect(seen.map((p) => p.phase)).toEqual(["loading", "running", "running"]);
  });
  it("names what C++ threw where it can", () => {
    expect(trapMessage("St12out_of_range was thrown unreachable")).toBe("Stopped: an index or key was out of range");
    expect(trapMessage("invalid_argument was thrown unreachable")).toBe("Stopped: it threw invalid_argument");
    expect(trapMessage("i was thrown unreachable")).toBe("Stopped: it threw an exception");
    expect(trapMessage("N8Solution4OopsE was thrown unreachable")).toBe("Stopped: it threw an exception");
    expect(trapMessage("bad_alloc was thrown unreachable")).toBe("Stopped: it used too much memory");
  });
  it("blames the code for a loop without end, not the runner", async () => {
    const running = runCases(fakes({ java: compiled, "wasm-run": () => [] }).engine, "java", "loop", judge, 3);
    await vi.advanceTimersByTimeAsync(10_000);
    expect((await running).neverRan).toBeUndefined();
  });

  it("ends a program that never stops, and keeps the compiler", async () => {
    const f = fakes({ java: compiled, "wasm-run": () => [] });
    const running = runCases(f.engine, "java", "loop", judge, 3);
    await vi.advanceTimersByTimeAsync(10_000);
    expect((await running).error).toBe("Stopped after 10 s: check for an infinite loop.");
    expect(f.ended).toEqual(["wasm-run"]);
  });

  it("gives a slow download time, then holds the program to its own limit", async () => {
    const f = fakes({ python: () => [], "py-runner": () => [{ progress: { phase: "loading" } }] });
    const running = runCases(f.engine, "python", "x", judge, 3);
    await vi.advanceTimersByTimeAsync(179_000);
    expect(f.ended).toEqual([]);
    await vi.advanceTimersByTimeAsync(2_000);
    expect((await running).error).toMatch(/took too long to load/);
  });

  it("points a compile error at the member's own line", async () => {
    const problems = [{ file: "/work/solution.cpp", line: 7, message: "use of undeclared identifier 'x'" }, { file: "main.cc", line: 90, message: "noise" }];
    const f = fakes({ cpp: () => [{ problems }] });
    expect((await runCases(f.engine, "cpp", "x", judge, 3)).error).toBe("Line 7: use of undeclared identifier 'x'");
  });

  it("says to keep the names when only our part fails to compile", async () => {
    const f = fakes({ java: () => [{ problems: [{ file: "Main.java", line: 80, message: "cannot find symbol" }] }] });
    expect((await runCases(f.engine, "java", "x", judge, 3)).error).toMatch(/cannot find symbol[\s\S]*Keep the names from the starter/);
  });

  it("a Python file that does not load is an error, not three failures", async () => {
    const f = fakes({ "py-runner": () => [{ stdout: lines("LLine 2: SyntaxError: invalid syntax"), trap: null }] });
    const run = await runCases(f.engine, "python", "def", judge, 3);
    expect([run.error, run.results.length]).toEqual(["Line 2: SyntaxError: invalid syntax", 0]);
  });

  it("compiles the same file once, and a changed one again", async () => {
    const f = fakes({ java: compiled, "wasm-run": () => [{ stdout: lines("S0", "R2", "D"), trap: null }] });
    for (const code of ["a", "a", "b"]) await runCases(f.engine, "java", code, judge, 1);
    expect(f.asked.java).toHaveLength(2);
    expect(f.asked["wasm-run"]).toHaveLength(3);
  });

  it("says how much of a download is done, in megabytes of the real download", async () => {
    const seen: RunProgress[] = [];
    const f = fakes({ cpp: () => [{ progress: { phase: "loading", done: 52, total: 104 } }, { problems: [] }] });
    await runCases(f.engine, "cpp", "x", judge, 1, (p) => seen.push(p));
    expect(seen[0].line).toMatch(/^Getting C\+\+: 13 of about 25 MB/);
  });

  it("ends every worker when the page closes", async () => {
    const f = fakes({ java: compiled, "wasm-run": () => [{ stdout: lines("S0", "R2", "D"), trap: null }] });
    await runCases(f.engine, "java", "a", judge, 1);
    f.engine.dispose();
    expect(f.ended.sort()).toEqual(["java", "wasm-run"]);
  });
});

describe("trapMessage", () => {
  it.each([
    ["Maximum call stack size exceeded", /recursion went too deep/],
    ["dereferencing a null pointer", /null/],
    ["array element access out of bounds", /outside the array/],
    ["memory access out of bounds", /outside its memory/],
    ["unreachable", /past the end/],
    ['WebAssembly.compile(): Compiling function #394:"Solution::twoSum" failed: expected 1 elements on the stack for fallthru, found 0 @+36120', /^Stopped: a loop in twoSum has no way out/],
  ])("%s", (raw, said) => expect(trapMessage(raw)).toMatch(said));
});
