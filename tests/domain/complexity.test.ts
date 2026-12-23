import { describe, expect, it } from "vitest";
import { GROWTH_CLASSES, compareGrowth, fitGrowth, growthAt, growthLabel, type GrowthClass } from "@/lib/domain/complexity";

const at = (sizes: number[], f: (n: number) => number) => sizes.map((n) => ({ n, y: Math.round(f(n)) }));
const SIZES = [8, 16, 32, 64, 128, 256];

describe("fitGrowth", () => {
  it.each<[GrowthClass, number[]]>([
    ["1", SIZES],
    ["log n", [16, 64, 256, 1024, 4096, 16384]],
    ["n", SIZES],
    ["n log n", SIZES],
    ["n^2", SIZES],
    ["n^3", [4, 8, 12, 16, 24, 32]],
    ["2^n", [4, 6, 8, 10, 12]],
    ["n!", [3, 4, 5, 6, 7]],
  ])("names %s through a constant in front and a fixed cost", (cls, sizes) => {
    expect(fitGrowth(at(sizes, (n) => 7 + 3 * growthAt(cls, n)))).toBe(cls);
    expect(fitGrowth(at(sizes, (n) => 2 + growthAt(cls, n)))).toBe(cls);
  });
  it("sees n² under a linear term", () => expect(fitGrowth(at(SIZES, (n) => n * n + 6 * n + 4))).toBe("n^2"));
  it("sees half a square, the shape of a triangle loop", () => expect(fitGrowth(at(SIZES, (n) => (n * (n - 1)) / 2 + 3))).toBe("n^2"));
  it("treats a stepped log as a log", () =>
    expect(fitGrowth(at([16, 64, 256, 1024, 4096], (n) => 4 * Math.ceil(Math.log2(n + 1)) + 2))).toBe("log n"));
  it("says nothing when the points follow no curve", () =>
    expect(fitGrowth([{ n: 8, y: 90 }, { n: 16, y: 12 }, { n: 32, y: 300 }, { n: 64, y: 20 }, { n: 128, y: 900 }])).toBeNull());
  it("says nothing on fewer than four sizes", () => expect(fitGrowth(at([8, 16, 32], (n) => n))).toBeNull());
});

describe("compareGrowth", () => {
  it("orders the classes from slowest to fastest growing", () => {
    expect(compareGrowth("n", "n^2")).toBe("slower");
    expect(compareGrowth("n^2", "n")).toBe("faster");
    expect(compareGrowth("n", "n")).toBe("same");
    for (let i = 1; i < GROWTH_CLASSES.length; i++) {
      expect(growthAt(GROWTH_CLASSES[i], 64)).toBeGreaterThan(growthAt(GROWTH_CLASSES[i - 1], 64));
    }
  });
  it("labels them the way they are written", () => expect(GROWTH_CLASSES.map(growthLabel)).toContain("O(n log n)"));
});
