import { describe, expect, it } from "vitest";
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
