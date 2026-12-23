/**
 * F36 — the practice sheet, checked by its rules and by running the JavaScript
 * answers. `pnpm check:drill` runs the other three languages.
 */
import { describe, expect, it } from "vitest";
import { growthAt } from "@/lib/domain/complexity";
import { fitsArgs, starterFor } from "@/lib/domain/problem-signature";
import { SHEET_TOPICS } from "@/lib/domain/problems";
import { BANK } from "@/lib/drill/bank";
import { JS_BANK } from "@/lib/drill/js-bank";
import { judgeScripts, judgeSetup } from "@/lib/drill/judge";
import { findJudged } from "@/lib/drill/judged";
import { runScripts } from "@/lib/drill/problem-runner";
import { SHEET } from "@/lib/drill/sheet";
import { DEFAULT_SIZES, MAX_CASE_BYTES, growthInput } from "@/lib/drill/sheet/growth";

const COMPANIES = /\b(google|amazon|meta|facebook|microsoft|apple inc|netflix|uber|bloomberg|leetcode|namaste|striver|neetcode)\b/i;

describe("the practice sheet", () => {
  it("uses each slug once, and none that a route or another problem already has", () => {
    const slugs = [...SHEET.map((p) => p.slug), ...BANK.map((p) => p.slug), ...JS_BANK.map((p) => p.slug), "complexity"];
    expect(slugs.filter((s, i) => slugs.indexOf(s) !== i)).toEqual([]);
    for (const p of SHEET) expect(p.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("gives every title once", () => {
    const titles = [...SHEET, ...BANK, ...JS_BANK].map((p) => p.title.toLowerCase());
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
  });

  describe.each(SHEET.map((p) => [p.slug, p] as const))("%s", (_slug, p) => {
    it("is written to the rules", () => {
      expect(SHEET_TOPICS).toContain(p.topic);
      expect(p.statement).toMatch(/\breturn/i);
      expect(p.statement.length).toBeGreaterThan(60);
      expect(p.constraints.length).toBeGreaterThan(0);
      expect(p.examples.length).toBeGreaterThan(0);
      expect(p.hints).toHaveLength(3);
      expect(new Set(p.hints).size).toBe(3);
      expect(p.approach.length).toBeGreaterThan(60);
      expect(JSON.stringify(p)).not.toMatch(COMPANIES);
    });

    it("has five or more different tests that fit its signature", () => {
      expect(p.tests.length).toBeGreaterThanOrEqual(5);
      expect(p.tests.length).toBeLessThanOrEqual(50);
      const args = p.tests.map((t) => JSON.stringify(t.args));
      expect(new Set(args).size).toBe(args.length);
      for (const t of p.tests) expect(fitsArgs(p.signature, t.args), JSON.stringify(t.args)).toBe(true);
    });

    it("builds a growth input of every size, the same one each time, that its answer can take", () => {
      const sizes = p.growth.sizes ?? DEFAULT_SIZES;
      expect(sizes.length).toBeGreaterThanOrEqual(5);
      expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
      expect(growthAt(p.growth.time, sizes.at(-1)!)).toBeLessThanOrEqual(300_000);
      for (const n of sizes) {
        const input = growthInput(p.growth, n);
        expect(fitsArgs(p.signature, input), `n = ${n}: ${JSON.stringify(input).slice(0, 200)}`).toBe(true);
        expect(JSON.stringify(input)).toBe(JSON.stringify(growthInput(p.growth, n)));
        expect(JSON.stringify(input).length).toBeLessThanOrEqual(MAX_CASE_BYTES);
      }
    });

    it("passes with its own answer and fails with the blank file", async () => {
      const judge = findJudged(p.slug)[0].judge;
      const scripts = judgeScripts(judge);
      const good = await runScripts(p.solutions.javascript, scripts, judgeSetup(judge));
      expect(good.error).toBeNull();
      expect(good.results.filter((r) => !r.passed)).toEqual([]);
      const blank = await runScripts(starterFor(p.signature, "javascript"), scripts, judgeSetup(judge));
      expect(blank.error).toBeNull();
      // Whatever a blank file may get right by luck, "Run" must not show all green.
      expect(blank.results.slice(0, 3).every((r) => r.passed)).toBe(false);
    });
  });
});
