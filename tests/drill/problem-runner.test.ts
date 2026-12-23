import { describe, expect, it, vi } from "vitest";
import { runScripts } from "@/lib/drill/problem-runner";

const run = (code: string, body: string, expected: unknown) =>
  runScripts(code, [{ name: "t", run: body, expected }]);

describe("problem runner", () => {
  it("runs a synchronous case", async () => {
    const r = await run("const add = (a, b) => a + b;", "return add(2, 3)", 5);
    expect(r).toMatchObject({ passed: 1, total: 1, error: null });
  });
  it("compares objects by content", async () => {
    expect((await run("const f = () => ({ b: 1, a: [2] })", "return f()", { a: [2], b: 1 })).passed).toBe(1);
  });
  it("awaits promises, and jumps the clock instead of waiting for it", async () => {
    const started = Date.now();
    const r = await run("const later = (v) => new Promise((r) => setTimeout(() => r(v), 60000));", "const t = Date.now(); const v = await later(7); return [v, Date.now() - t]", [7, 60000]);
    expect(r.passed).toBe(1);
    expect(Date.now() - started).toBeLessThan(2000);
  });
  it("fires timers in due order, and lets a cleared one go", async () => {
    const r = await run("", "const out = []; setTimeout(() => out.push('b'), 20); setTimeout(() => out.push('a'), 10); const x = setTimeout(() => out.push('x'), 5); clearTimeout(x); await wait(30); return out", ["a", "b"]);
    expect(r.passed).toBe(1);
  });
  it("runs intervals until they are cleared", async () => {
    const r = await run("", "let n = 0; const id = setInterval(() => n++, 10); await wait(35); clearInterval(id); await wait(50); return n", 3);
    expect(r.passed).toBe(1);
  });
  it("says so when a promise never settles", async () => {
    const r = await run("const f = () => new Promise(() => {});", "return await f()", 1);
    expect(r.passed).toBe(0);
    expect(r.results[0].actual).toMatch(/never settled/i);
  });
  it("stops an infinite loop, in a function or at the top level", async () => {
    expect((await run("const f = () => { while (true) {} }", "return f()", 1)).results[0].actual).toMatch(/timed out/i);
    expect((await run("while (true) {}", "return 1", 1)).error).toMatch(/timed out/i);
  }, 15_000);
  const three = (body: string) => ["a", "b", "c"].map((name) => ({ name, run: body, expected: 1 }));
  it("gives the whole run one time limit, and says so for the cases it never reached", async () => {
    const started = Date.now();
    const r = await runScripts("const f = () => { while (true) {} }", [...three("return f()"), ...three("return f()")]);
    expect(Date.now() - started).toBeLessThan(6_000);
    expect(r.results).toHaveLength(6);
    expect(r.results[0].actual).toMatch(/^Timed out/);
    expect(r.results[5].actual).toBe("Not run: the earlier cases used up the time limit");
  }, 15_000);
  it("stops endless recursion and endless memory with a plain reason", async () => {
    expect((await run("const f = (n) => f(n + 1) + 1", "return f(0)", 1)).results[0].actual).toBe("Stopped: the recursion went too deep");
    expect((await run("const f = () => { let s = 'x'; while (true) s += s; }", "return f()", 1)).results[0].actual).toBe("Stopped: it used too much memory");
  }, 15_000);
  it("still works for the next person after a run that broke the sandbox", async () => {
    const deep = "const f = (n) => f(n + 1) + 1";
    // Two at once: the second must not inherit what the first one broke.
    const [a, b] = await Promise.all([runScripts(deep, three("return f(0)")), run("", "return 1", 1)]);
    expect(a.results.map((c) => c.passed)).toEqual([false, false, false]);
    expect(b.passed).toBe(1);
    expect((await run("", "return 2", 2)).passed).toBe(1);
  }, 15_000);
  it("ends one built-in call that would run for a minute, and never holds up the rest of the server", async () => {
    let ticks = 0;
    const clock = setInterval(() => ticks++, 50);
    const slow = ["new Array(2147483647).map((_, i) => i).length", "/^(a+)+$/.test('a'.repeat(40) + 'b') ? 1 : 0"];
    const started = Date.now();
    const runs = await Promise.all(slow.map((s) => runScripts(`const f = () => ${s}`, three("return f()"))));
    clearInterval(clock);
    expect(Date.now() - started).toBeLessThan(6_500);
    expect(ticks).toBeGreaterThan(40);
    for (const r of runs) expect(r.results.map((c) => c.actual)).toEqual(["Timed out: check for an infinite loop", "Not run: the earlier cases used up the time limit", "Not run: the earlier cases used up the time limit"]);
  }, 15_000);
  it("serves a crowd a few at a time, without holding up the rest of the server", async () => {
    const inPlace = vi.spyOn(console, "error").mockImplementation(() => {});
    let longest = 0;
    let last = Date.now();
    const beat = setInterval(() => { longest = Math.max(longest, Date.now() - last); last = Date.now(); }, 20);
    const runs = await Promise.all(Array.from({ length: 40 }, (_, i) => run("", `return ${i};`, i)));
    clearInterval(beat);
    expect(runs.every((r) => r.passed)).toBe(true);
    expect(inPlace).not.toHaveBeenCalled();
    expect(longest).toBeLessThan(1_000);
    inPlace.mockRestore();
  }, 20_000);
  it("lets recursion go a few thousand calls deep", async () => {
    expect((await run("const sum = (n) => n === 0 ? 0 : 1 + sum(n - 1)", "return sum(4000)", 4000)).passed).toBe(1);
  });
  it("has no key, file or network to give away", async () => {
    const r = await run("", "return [typeof process, typeof require, typeof fetch, typeof globalThis.constructor.constructor('return this')().process]", ["undefined", "undefined", "undefined", "undefined"]);
    expect(r.passed).toBe(1);
  });
  it("reports a syntax error once, not once per case", async () => {
    const r = await runScripts("function (", [{ name: "a", run: "return 1", expected: 1 }, { name: "b", run: "return 1", expected: 1 }]);
    expect(r.error).toMatch(/SyntaxError/);
    expect(r.passed).toBe(0);
    expect(r.total).toBe(2);
  });
  it("reports what was thrown", async () => {
    expect((await run("const f = () => { throw new TypeError('no') }", "return f()", 1)).results[0].actual).toBe("TypeError: no");
    expect((await run("", "await Promise.reject(new Error('later'))", 1)).results[0].actual).toBe("Error: later");
  });
  it("keeps console output, top level apart from each case", async () => {
    const r = await run("console.log('hi', { a: 1 }); const f = (x) => { console.log('in', x); return x; };", "return f(1)", 1);
    expect(r.logs).toEqual(["hi {\"a\":1}"]);
    expect(r.results[0].logs).toEqual(["in 1"]);
  });
  it("bounds a console flood", async () => {
    const r = await run("for (let i = 0; i < 5000; i++) console.log('x'.repeat(1000));", "return 1", 1);
    expect(r.logs.length).toBeLessThanOrEqual(101);
    expect(r.logs.every((l) => l.length <= 500)).toBe(true);
  });
  it("gives each case a clean world", async () => {
    const r = await runScripts("let n = 0; const bump = () => ++n;", [{ name: "a", run: "return bump()", expected: 1 }, { name: "b", run: "return bump()", expected: 1 }]);
    expect(r.passed).toBe(2);
  });
  it("reaches nothing on the host", async () => {
    const r = await run("", "return [typeof process, typeof require, typeof fetch, typeof globalThis.std]", ["undefined", "undefined", "undefined", "undefined"]);
    expect(r.passed).toBe(1);
  });
});
