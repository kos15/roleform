/**
 * The library is checked by running it: a problem whose own answer fails its
 * own tests would mark a correct member wrong, and one its blank starter passes
 * would mark an empty file right.
 */
import { describe, expect, it } from "vitest";
import { PROBLEM_LANGUAGES, SHEET_TOPICS } from "@/lib/domain/problems";
import { PROBLEMS, casesIn, findProblem, growthCases, problemCard, sampleOf } from "@/lib/drill/library";
import { BANK } from "@/lib/drill/bank";
import { runScripts } from "@/lib/drill/problem-runner";

describe("problem library", () => {
  it("holds the whole DSA bank and the JavaScript set, each slug once", () => {
    const slugs = PROBLEMS.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const b of BANK) expect(slugs).toContain(b.slug);
    expect(PROBLEMS.filter((p) => p.track === "javascript").length).toBeGreaterThanOrEqual(24);
    for (const d of ["easy", "medium", "hard"]) expect(PROBLEMS.some((p) => p.track === "javascript" && p.difficulty === d)).toBe(true);
  });
  it("offers every DSA problem in all four languages, under a sheet topic, with an input that grows", () => {
    for (const p of PROBLEMS.filter((p) => p.track === "dsa")) {
      expect(Object.keys(p.starters), p.slug).toEqual([...PROBLEM_LANGUAGES]);
      expect(Object.keys(p.solutions).sort(), p.slug).toEqual([...PROBLEM_LANGUAGES].sort());
      expect(SHEET_TOPICS, p.slug).toContain(p.topic);
      expect(p.judge?.cases.length, p.slug).toBe(p.scripts.length);
      expect(growthCases(p.growth!).length, p.slug).toBeGreaterThanOrEqual(5);
    }
    for (const p of PROBLEMS.filter((p) => p.track === "javascript")) expect([p.judge, p.growth, casesIn(p, "java")]).toEqual([null, null, null]);
  });
  it("finds a problem by slug, and nothing for a made-up one", () => {
    expect(findProblem("two-sum")?.title).toBe("Two Sum");
    expect(findProblem("__proto__")).toBeNull();
  });
  it("a card carries no solution, test or hint", () => {
    const json = JSON.stringify(PROBLEMS.map(problemCard));
    expect(json).not.toMatch(/function \w*\(|=>/);
    expect(json).not.toMatch(/"(tests|solutions?|hints|approach)"/);
  });
  it("a blurb says what to do, not only what an input is", () => {
    expect(problemCard(findProblem("best-time-stock")!).blurb).toMatch(/return/i);
  });
  it("shows a short plain blurb on every card", () => {
    for (const p of PROBLEMS) {
      const { blurb } = problemCard(p);
      expect(blurb.length, p.slug).toBeGreaterThan(15);
      expect(blurb.length, p.slug).toBeLessThanOrEqual(160);
      expect(blurb, p.slug).not.toContain("`");
    }
  });
  it.each(PROBLEMS.map((p) => [p.slug, p] as const))("%s: the reference passes, the starter does not", async (_slug, p) => {
    expect(p.scripts.length).toBeGreaterThanOrEqual(4);
    expect(p.hints).toHaveLength(3);
    const good = await runScripts(p.solutions.javascript!, p.scripts, p.setup);
    expect(good.results.filter((r) => !r.passed), JSON.stringify(good)).toEqual([]);
    expect(good.error).toBeNull();
    const blank = await runScripts(p.starters.javascript!, p.scripts, p.setup);
    expect(blank.error).toBeNull();
    expect(blank.passed).toBeLessThan(blank.total);
    expect(sampleOf(p.scripts).length).toBeLessThan(p.scripts.length);
  });
});
