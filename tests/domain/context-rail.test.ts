import { describe, expect, it } from "vitest";
import {
  nextRoadmapStep,
  nextLearningStep,
  nextUnanswered,
  weakTopics,
  bulletsUsed,
  railTab,
} from "@/lib/domain/context-rail";

describe("nextRoadmapStep", () => {
  const items = [
    { label: "A", href: "/a", doneAt: new Date() },
    { label: "B", href: null, doneAt: null },
    { label: "C", href: "/c", doneAt: null },
  ];
  it("counts n of m and returns the first unticked step", () => {
    expect(nextRoadmapStep(items)).toEqual({ done: 1, total: 3, next: { label: "B", href: null } });
  });
  it("has no next step when every step is ticked", () => {
    const all = items.map((i) => ({ ...i, doneAt: new Date() }));
    expect(nextRoadmapStep(all)).toEqual({ done: 3, total: 3, next: null });
  });
});

describe("nextLearningStep", () => {
  const steps = [
    { id: "s2", ordinal: 1, isPrimary: true },
    { id: "alt", ordinal: 0, isPrimary: false },
    { id: "s1", ordinal: 0, isPrimary: true },
  ];
  it("returns the earliest primary step in plan order", () => {
    expect(nextLearningStep(steps, new Set())?.id).toBe("s1");
  });
  it("skips steps the user already ticked on the roadmap", () => {
    expect(nextLearningStep(steps, new Set(["s1"]))?.id).toBe("s2");
  });
  it("returns null when every primary is ticked", () => {
    expect(nextLearningStep(steps, new Set(["s1", "s2"]))).toBeNull();
  });
});

describe("nextUnanswered", () => {
  const qs = [
    { id: "a", likely: false },
    { id: "b", likely: true },
    { id: "c", likely: true },
  ];
  it("prefers a likely question with no answer yet, in list order", () => {
    expect(nextUnanswered(qs, new Set())?.id).toBe("b");
    expect(nextUnanswered(qs, new Set(["b"]))?.id).toBe("c");
  });
  it("falls back to any unanswered question", () => {
    expect(nextUnanswered(qs, new Set(["b", "c"]))?.id).toBe("a");
    expect(nextUnanswered(qs, new Set(["a", "b", "c"]))).toBeNull();
  });
});

describe("weakTopics", () => {
  it("ranks topics by misses across finished rounds, ignoring clean topics", () => {
    const rounds = [
      [
        { topic: "SQL", answerIndex: 0, pick: 1 },
        { topic: "SQL", answerIndex: 0, pick: null },
        { topic: "Go", answerIndex: 2, pick: 2 },
        { topic: "K8s", answerIndex: 1, pick: 0 },
      ],
      [{ topic: "K8s", answerIndex: 1, pick: 1 }],
    ];
    expect(weakTopics(rounds)).toEqual([
      { topic: "SQL", missed: 2, asked: 2 },
      { topic: "K8s", missed: 1, asked: 2 },
    ]);
  });
  it("caps the list", () => {
    const qs = ["a", "b", "c", "d"].map((topic) => ({ topic, answerIndex: 0, pick: 1 }));
    expect(weakTopics([qs], 2)).toHaveLength(2);
  });
});

describe("bulletsUsed", () => {
  it("counts distinct source bullets drafted out of the profile's bullets", () => {
    expect(bulletsUsed(["x", "y", "x"], new Set(["x", "y", "z"]))).toEqual({ used: 2, total: 3 });
  });
  it("never counts a bullet retired since the run, so used cannot pass total", () => {
    expect(bulletsUsed(["x", "gone"], new Set(["x"]))).toEqual({ used: 1, total: 1 });
  });
});

describe("railTab", () => {
  it("reads the section from the pathname", () => {
    expect(railTab("/analysis/abc/prep")).toBe("prep");
    expect(railTab("/analysis/abc/rapid/db")).toBe("rapid");
    expect(railTab("/analysis/abc/resumes")).toBe("resumes");
    expect(railTab("/analysis/abc")).toBe("resumes");
    expect(railTab("/analysis/abc/portfolio")).toBeNull();
  });
});
