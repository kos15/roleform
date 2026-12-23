import { describe, expect, it } from "vitest";
import { lessonFor } from "@/lib/content/complexity/by-class";
import { LESSONS, findLesson } from "@/lib/content/complexity/lessons";
import { GROWTH_CLASSES } from "@/lib/domain/complexity";
import { appends, choiceTree, countCalls, curveThrough, fibTree, halvings, mergeRounds, openCalls, pairs, placeCalls, searchChecks, sumSteps, timeWords, visitedPairs } from "@/lib/domain/complexity-figures";
import { measureJs } from "@/lib/drill/trace/measure";
import { filesUnder, importsOf, sourceOf } from "../structure/files";

describe("complexity lessons", () => {
  it("has twelve, each with its own slug and figure", () => {
    expect(LESSONS).toHaveLength(12);
    expect(new Set(LESSONS.map((l) => l.slug)).size).toBe(12);
    expect(new Set(LESSONS.map((l) => l.figure)).size).toBe(12);
  });

  it.each(LESSONS.map((l) => [l.slug, l] as const))("%s: the example measures as stated", (_slug, lesson) => {
    const { signature, code, sizes, input, time, space, notes } = lesson.example;
    const report = measureJs({ signature, resultFrom: "return" }, code, sizes.map((n) => ({ n, args: input(n) })));
    expect(report.unknown).toEqual([]);
    expect([report.time, report.space]).toEqual([time, space]);
    expect(report.points).toHaveLength(sizes.length);
    // One note for every line, and every line that does something has one.
    const lines = code.split("\n");
    expect(notes).toHaveLength(lines.length);
    lines.slice(1).forEach((line, i) => { if (!/^\s*}\s*$/.test(line)) expect(notes[i + 1], line).not.toBe(""); });
  });

  it("asks checks with a real answer and an explanation", () => {
    for (const l of LESSONS) {
      expect(l.check.length).toBeGreaterThan(0);
      for (const c of l.check) {
        expect(c.answer).toBeGreaterThanOrEqual(0);
        expect(c.answer).toBeLessThan(c.options.length);
        expect(c.why).not.toBe("");
      }
    }
  });

  it("uses no em-dash in its words", () => {
    expect(JSON.stringify(LESSONS)).not.toContain("—");
  });

  it("points every growth class at a real lesson, without loading the lessons", () => {
    for (const cls of GROWTH_CLASSES) expect(findLesson(lessonFor(cls))).toBeDefined();
    expect(importsOf("lib/content/complexity/by-class.ts").filter((s) => s.includes("lessons"))).toEqual([]);
  });
});

describe("figure maths", () => {
  it("halves and pairs", () => {
    expect(halvings(16)).toEqual([16, 8, 4, 2, 1]);
    expect(pairs(4)).toBe(6);
    expect(visitedPairs(4, 4)).toEqual([[0, 1], [0, 2], [0, 3], [1, 2]]);
    expect(visitedPairs(4, 99)).toHaveLength(pairs(4));
  });
  it("counts lesson one's loop as the visualiser does", () => {
    const moments = sumSteps([4, 1, 7]);
    const lesson = findLesson("counting-steps")!.example;
    const measured = measureJs({ signature: lesson.signature, resultFrom: "return" }, lesson.code, [{ n: 3, args: [[4, 1, 7]] }]).points[0];
    expect(moments).toHaveLength(measured.steps);
    expect(moments.at(-1)).toMatchObject({ sum: 12, tally: { 2: 1, 3: 4, 4: 3, 6: 1 } });
  });
  it("searches, merges and appends", () => {
    expect([searchChecks(10, 0), searchChecks(10, 9), searchChecks(10, null)]).toEqual([1, 10, 10]);
    expect(mergeRounds([4, 2, 3, 1])).toEqual([[[4], [2], [3], [1]], [[2, 4], [1, 3]], [[1, 2, 3, 4]]]);
    expect(appends(9)).toMatchObject({ capacity: 16, copied: 8, copiedInAll: 15 });
    expect(appends(8)).toMatchObject({ capacity: 8, copied: 0, copiedInAll: 7 });
  });
  it("grows call trees, and a memo prunes them", () => {
    expect(countCalls(choiceTree([1, 2, 3], 3))).toBe(15);
    expect(countCalls(fibTree(6, false))).toBe(25);
    expect(countCalls(fibTree(6, true))).toBe(11);
    expect(countCalls(fibTree(6, true), (c) => c.saved)).toBe(3);
    const placed = placeCalls(choiceTree([1, 2], 2));
    expect([placed.leaves, placed.depth]).toEqual([4, 2]);
    expect(placed.nodes[0].x).toBe(1.5);
  });
  it("raises and unwinds the stack", () => {
    expect([0, 1, 4, 5, 8].map((t) => openCalls(3, t))).toEqual([0, 1, 4, 3, 0]);
  });
  it("puts a curve through points and words on time", () => {
    const curve = curveThrough([{ n: 1, y: 5 }, { n: 2, y: 7 }, { n: 4, y: 11 }], "n");
    expect(curve(8)).toBeCloseTo(19);
    expect(curveThrough([{ n: 1, y: 3 }, { n: 9, y: 3 }], "1")(100)).toBe(3);
    expect([timeWords(10), timeWords(2e8), timeWords(1e30)]).toEqual(["instant", "about 2 seconds", "longer than a lifetime"]);
  });
});

describe("the figures", () => {
  it("move only when the reader moves them: no timers (§9)", () => {
    for (const f of filesUnder("app/(app)/practice/complexity")) expect(sourceOf(f), f).not.toMatch(/setInterval|setTimeout|requestAnimationFrame/);
  });
});
