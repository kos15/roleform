/** F36 — what the visualiser says and draws, and how it reads runs that end badly. */
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { filesUnder, sourceOf } from "../structure/files";
import type { Executed } from "@/components/run-engine";
import type { Traced } from "@/lib/drill/trace/program";
import { growthReport, type GrowthPoint } from "@/lib/domain/trace";

vi.mock("server-only", () => ({}));
vi.mock("next/link", () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));

// Vitest compiles JSX to React.createElement here.
vi.stubGlobal("React", React);

const { WalkView } = await import("@/app/(app)/practice/[slug]/visualiser/walk");
const { GrowthView } = await import("@/app/(app)/practice/[slug]/visualiser/growth");
const { grow, walk } = await import("@/app/(app)/practice/[slug]/visualiser/tracing");

const here = async (_: string, files: Record<string, string>, stdin: string): Promise<Executed> => {
  const lines: string[] = [];
  new Function("print", "stdin", files["main.js"])((l: string) => lines.push(l), stdin);
  return { stdout: lines.join("\n"), trap: null };
};
const sum: Traced = { signature: { kind: "function", name: "total", params: [{ name: "nums", type: "int[]" }], returns: "int" }, resultFrom: "return" };
const SUM = "function total(nums) {\n  let t = 0;\n  for (let i = 0; i < nums.length; i++) {\n    t += nums[i];\n  }\n  return t;\n}";
const job = (code = SUM, execute: unknown = here) => ({ engine: { execute } as never, judge: sum, language: "javascript" as const, code });
const sizes = (ns: number[]) => ({ size: "items in nums", sizes: ns.map((n) => ({ n, args: [Array(n).fill(1)] })) });
const quiet = () => {};
const walked = async (at: number) => {
  const r = await walk(job(), [[5, 6]], quiet);
  if (!r.ok) throw new Error(r.error);
  return renderToStaticMarkup(<WalkView trace={r.trace} note={r.note} code={SUM} at={at} onAt={quiet} />);
};
const growth = async (code: string, ns = [8, 16, 32, 64, 128, 256], execute: unknown = here) => {
  const r = await grow(job(code, execute), sizes(ns), quiet, () => true);
  if (!r.ok) throw new Error(r.error);
  return renderToStaticMarkup(<GrowthView measured={r.measured} code={code} onMark={quiet} />);
};

describe("step by step", () => {
  it("counts the steps, names the next line, and shows time and space so far", async () => {
    const html = await walked(3);
    expect(html).toMatch(/Step 4 of \d+/);
    expect(html).toContain("Runs next: line 3");
    expect(html).toMatch(/<h3>Time<\/h3>.*<b>3<\/b> steps so far/);
    expect(html).toMatch(/<h3>Space<\/h3>.*cells now/);
    // nums is drawn with i standing on a cell.
    expect(html).toMatch(/data-here="true"><small>\d<\/small><span>\d<\/span><b>i<\/b>/);
  });
  it("ends on what came back", async () => {
    const r = await walk(job(), [[5, 6]], quiet);
    const html = await walked(r.ok ? r.trace.steps.length - 1 : 0);
    expect(html).toContain("The call has returned.");
    expect(html).toMatch(/<dt>result<\/dt><dd>11<\/dd>/);
  });
  it("shows the steps before a throw, and why it stopped", async () => {
    const r = await walk(job("function total(nums) {\n  const a = null;\n  return a.b;\n}"), [[1]], quiet);
    expect(r).toMatchObject({ ok: true, note: expect.stringMatching(/^It ended here\. TypeError/) });
  });
  it("stops an endless loop at a number of steps and says so", async () => {
    const r = await walk(job("function total(nums) {\n  while (true) {}\n}"), [[1]], quiet);
    expect(r).toMatchObject({ ok: true, note: expect.stringMatching(/^Only the first 2,000 steps are here\. If it should have finished/) });
  });
  it("gives the reason when the code doesn't load at all", async () => {
    expect(await walk(job("function total("), [[1]], quiet)).toMatchObject({ ok: false });
    expect(await walk(job(SUM, async () => ({ error: "Line 2: x" })), [[1]], quiet)).toEqual({ ok: false, error: "Line 2: x" });
  });
});

describe("growth", () => {
  it("names the trend for these inputs, never as a proof or a percentage, and links to the lesson", async () => {
    const html = await growth(SUM);
    expect(html).toContain("Steps grew like O(n) on these inputs, n = 8 to 256");
    expect(html).toContain('href="/practice/complexity/big-o"');
    expect(html).toMatch(/O\(n\), the closest/);
    expect(html).not.toMatch(/\d%/);
  });
  it("points at the line that costs the most", async () => {
    const pairs = "function total(nums) {\n  let t = 0;\n  for (let i = 0; i < nums.length; i++) {\n    for (let j = 0; j < nums.length; j++) {\n      t += 1;\n    }\n  }\n  return t;\n}";
    const html = await growth(pairs);
    expect(html).toContain("Steps grew like O(n²)");
    expect(html.match(/data-most="true"/g)).toHaveLength(1);
  });
  it("names no growth when a call's cost is unknown", async () => {
    const html = await growth("function total(nums) {\n  nums.frobnicate = () => 1;\n  return nums.frobnicate();\n}");
    expect(html).toContain("frobnicate");
    expect(html).not.toMatch(/grew like/);
  });
  it("keeps the sizes that finished when a larger one is too slow", async () => {
    const slow = (l: string, f: Record<string, string>, stdin: string) => (stdin.length > 150 ? Promise.resolve({ error: "Stopped after 3 s", late: true }) : here(l, f, stdin));
    const html = await growth(SUM, [8, 16, 32, 64, 128], slow);
    expect(html).toContain("n = 64 took more than 3 s, so the measuring ends before it.");
    expect(html).toContain("it takes four sizes to see a trend");
  });
  it("gives the reason alone when not even the smallest size finished", async () => {
    const run = (code: string, execute: unknown = here) => grow(job(code, execute), sizes([8, 16, 32, 64]), quiet, () => true);
    expect(await run(SUM, async () => ({ error: "x", late: true }))).toEqual({ ok: false, error: "Even n = 8 took more than 3 s. Check for a loop that never ends." });
    expect(await run("function total(nums) {\n  return null.x;\n}")).toEqual({ ok: false, error: expect.stringMatching(/^TypeError/) });
  });
  it("stops asking once nobody is waiting", async () => {
    const execute = vi.fn(here);
    await grow(job(SUM, execute), sizes([8, 16, 32, 64]), quiet, () => execute.mock.calls.length < 2);
    expect(execute).toHaveBeenCalledTimes(2);
  });
  it("says exponential in words, with how fast", () => {
    const points: GrowthPoint[] = [4, 5, 6, 7, 8, 9].map((n) => ({ n, steps: 3 * 2 ** n, peak: n, lines: { 1: 2 ** n } }));
    const html = renderToStaticMarkup(<GrowthView measured={{ ...growthReport(points, []), points, unknown: [], size: "n", stopped: null }} code="x" onMark={quiet} />);
    expect(html).toContain("Steps grew exponentially on these inputs, n = 4 to 9");
    expect(html).toContain("multiplied by about 2 each time n went up by one");
  });
});

describe("the visualiser's files", () => {
  it("keeps the stepper and the line it is on in sight on a phone, under the site's header", () => {
    const css = sourceOf("app/globals.css");
    const phone = css.slice(css.indexOf("/* Phones scroll the page"), css.indexOf(".viz-split {"));
    expect(phone).toMatch(/\.workbench-panel\[data-panel="visualiser"\] \{ overflow: visible; \}/);
    expect(phone).toMatch(/\.viz-stepper \{ position: sticky; top: var\(--nav-h, 0px\);/);
    expect(sourceOf("app/(app)/practice/[slug]/visualiser/visualiser.tsx")).toContain("useNavHeight()");
    const walk = sourceOf("app/(app)/practice/[slug]/visualiser/walk.tsx");
    expect(walk.indexOf("<Strip")).toBeLessThan(walk.indexOf('className="viz-body"'));
  });
  const files = filesUnder("app/(app)/practice/[slug]/visualiser");
  it("move nothing on their own", () => {
    expect(files.length).toBeGreaterThan(4);
    for (const f of files) expect(sourceOf(f), f).not.toMatch(/setInterval|setTimeout|requestAnimationFrame/);
  });
  it("draw every problem's first test, in JavaScript, without falling over", async () => {
    const { JUDGED } = await import("@/lib/drill/judged");
    const { structuresOf } = await import("@/lib/domain/trace-view");
    for (const p of JUDGED) {
      const r = await walk({ engine: { execute: here } as never, judge: p.judge, language: "javascript", code: p.solutions.javascript }, p.judge.cases[0].args, quiet);
      if (!r.ok) throw new Error(`${p.slug}: ${r.error}`);
      for (const at of [0, r.trace.steps.length >> 1, r.trace.steps.length - 1]) {
        expect(renderToStaticMarkup(<WalkView trace={r.trace} note={r.note} code={p.solutions.javascript} at={at} onAt={quiet} />).length, p.slug).toBeGreaterThan(500);
        const keys = structuresOf(r.trace.steps[at], r.trace.pointers).map((s) => s.key);
        expect(new Set(keys).size, p.slug).toBe(keys.length);
      }
    }
  }, 60_000);
});
