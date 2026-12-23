import { describe, expect, it } from "vitest";
import {
  DEFAULT_PROBLEM_FILTER,
  ProblemProgressInput,
  SubmitProblemInput,
  dayStreaks,
  filterFromQuery,
  filterProblems,
  filterToQuery,
  groupByTopic,
  oneStatementPerLine,
  sameJson,
  statusBySlug,
  topicCounts,
  type ProblemCard,
} from "@/lib/domain/problems";

const card = (slug: string, o: Partial<ProblemCard> = {}): ProblemCard => ({
  slug, title: slug, blurb: "", track: "dsa", difficulty: "easy", topic: "Arrays", languages: ["javascript", "python"], minutes: 15, ...o,
});
const cards = [
  card("two-sum", { title: "Two Sum", topic: "Hashing" }),
  card("debounce", { title: "Debounce", track: "javascript", topic: "Timers", difficulty: "medium", blurb: "Wait for quiet", languages: ["javascript"], minutes: 25 }),
  card("edit-distance", { title: "Edit Distance", topic: "DP", difficulty: "hard", minutes: 40 }),
];
const state = { status: new Map([["two-sum", "solved" as const], ["debounce", "attempted" as const]]), bookmarked: new Set(["edit-distance"]) };
const slugs = (f: Partial<typeof DEFAULT_PROBLEM_FILTER>) =>
  filterProblems(cards, state, { ...DEFAULT_PROBLEM_FILTER, ...f }).map((c) => c.slug);

describe("problem list filters", () => {
  it("shows everything in bank order by default", () => expect(slugs({})).toEqual(["two-sum", "debounce", "edit-distance"]));
  it("narrows by track, difficulty and topic", () => {
    expect(slugs({ track: "javascript" })).toEqual(["debounce"]);
    expect(slugs({ difficulty: "hard" })).toEqual(["edit-distance"]);
    expect(slugs({ topics: ["Hashing", "DP"] })).toEqual(["two-sum", "edit-distance"]);
  });
  it("searches title, topic and blurb, ignoring case", () => {
    expect(slugs({ q: "  TWO " })).toEqual(["two-sum"]);
    expect(slugs({ q: "quiet" })).toEqual(["debounce"]);
    expect(slugs({ q: "dp" })).toEqual(["edit-distance"]);
  });
  it("filters by the member's own progress", () => {
    expect(slugs({ status: "solved" })).toEqual(["two-sum"]);
    expect(slugs({ status: "attempted" })).toEqual(["debounce"]);
    expect(slugs({ status: "new" })).toEqual(["edit-distance"]);
    expect(slugs({ status: "saved" })).toEqual(["edit-distance"]);
  });
  it("sorts by difficulty both ways without touching the input", () => {
    expect(slugs({ sort: "hardest" })[0]).toBe("edit-distance");
    expect(slugs({ sort: "easiest" })[0]).toBe("two-sum");
    expect(cards[0].slug).toBe("two-sum");
  });
  it("survives a round trip through the address bar, and ignores junk in it", () => {
    const f = { ...DEFAULT_PROBLEM_FILTER, q: "sum", topics: ["Hashing", "DP"], difficulty: "hard" as const, sort: "hardest" as const };
    expect(filterFromQuery(new URLSearchParams(filterToQuery(f)))).toEqual(f);
    expect(filterToQuery(DEFAULT_PROBLEM_FILTER)).toBe("");
    expect(filterFromQuery(new URLSearchParams("difficulty=impossible&sort=x"))).toEqual(DEFAULT_PROBLEM_FILTER);
  });
  it("counts problems per topic, in learning order and then as first seen", () =>
    expect(topicCounts([card("t", { topic: "Timers" }), card("g", { topic: "Graphs" }), card("h", { topic: "Hashing" }), card("a"), card("b")])).toEqual([
      { topic: "Arrays", count: 2 },
      { topic: "Graphs", count: 1 },
      { topic: "Timers", count: 1 },
      { topic: "Hashing", count: 1 },
    ]));
  it("leaves the bank order alone under the topic sort, and keeps it in the address", () => {
    expect(slugs({ sort: "topic" })).toEqual(["two-sum", "debounce", "edit-distance"]);
    expect(filterFromQuery(new URLSearchParams("sort=topic")).sort).toBe("topic");
  });
});

describe("groupByTopic", () => {
  const list = [
    card("debounce", { topic: "Timers" }),
    card("islands", { topic: "Graphs" }),
    card("hard", { difficulty: "hard" }),
    card("easy-1"),
    card("medium", { difficulty: "medium" }),
    card("easy-2"),
  ];
  const groups = groupByTopic(list, new Map([["easy-1", "solved" as const], ["hard", "attempted" as const]]));
  it("puts the sheet's topics first, then the rest as first seen", () =>
    expect(groups.map((g) => g.topic)).toEqual(["Arrays", "Graphs", "Timers"]));
  it("orders a topic easy first, keeping ties as they were, and counts what is solved", () => {
    expect(groups[0].cards.map((c) => c.slug)).toEqual(["easy-1", "easy-2", "medium", "hard"]);
    expect(groups.map((g) => g.solved)).toEqual([1, 0, 0]);
    expect(list[2].slug).toBe("hard");
  });
});

describe("status", () => {
  it("one full pass is solved for good; anything less is attempted", () => {
    const s = statusBySlug([
      { slug: "a", passed: 2, total: 6 }, { slug: "a", passed: 6, total: 6 }, { slug: "a", passed: 1, total: 6 },
      { slug: "b", passed: 5, total: 6 },
    ]);
    expect(s.get("a")).toBe("solved");
    expect(s.get("b")).toBe("attempted");
    expect(s.get("c")).toBeUndefined();
  });
});

describe("streaks", () => {
  const now = new Date("2026-12-22T14:00:00Z");
  const at = (...d: string[]) => d.map((x) => new Date(x));
  it("is zero with no submissions", () => expect(dayStreaks([], "UTC", now)).toEqual({ current: 0, longest: 0 }));
  it("counts today, or holds from yesterday until today is over", () => {
    expect(dayStreaks(at("2026-12-22T01:00:00Z", "2026-12-21T01:00:00Z"), "UTC", now).current).toBe(2);
    expect(dayStreaks(at("2026-12-21T01:00:00Z", "2026-12-20T01:00:00Z"), "UTC", now).current).toBe(2);
    expect(dayStreaks(at("2026-12-20T01:00:00Z"), "UTC", now).current).toBe(0);
  });
  it("keeps the longest run after a gap, and counts a day once", () => {
    const r = dayStreaks(at("2026-12-22T01:00:00Z", "2026-12-22T09:00:00Z", "2026-12-10T01:00:00Z", "2026-12-11T01:00:00Z", "2026-12-12T01:00:00Z"), "UTC", now);
    expect(r).toEqual({ current: 1, longest: 3 });
  });
  it("uses the member's own midnight", () => {
    // 20:00Z on the 21st is already the 22nd in Kolkata.
    expect(dayStreaks(at("2026-12-21T20:00:00Z", "2026-12-21T10:00:00Z"), "Asia/Kolkata", now).current).toBe(2);
    expect(dayStreaks(at("2026-12-21T20:00:00Z"), "Not/AZone", now).longest).toBe(1);
  });
  it("runs across a month end and a clock change", () =>
    expect(dayStreaks(at("2026-10-31T12:00:00Z", "2026-11-01T12:00:00Z", "2026-11-02T12:00:00Z"), "America/New_York", now).longest).toBe(3));
});

describe("sameJson", () => {
  it("compares objects by content, not key order", () => {
    expect(sameJson({ a: 1, b: [1, { c: null }] }, { b: [1, { c: null }], a: 1 })).toBe(true);
    expect(sameJson({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(sameJson([1, 2], { 0: 1, 1: 2 })).toBe(false);
    expect(sameJson(null, {})).toBe(false);
    expect(sameJson(0.1 + 0.2, 0.3)).toBe(true);
  });
});

describe("inputs", () => {
  const ok = { slug: "two-sum", language: "javascript", code: "function f(){}" };
  it("takes only a language we run, and code within the limit", () => {
    expect(SubmitProblemInput.safeParse(ok).success).toBe(true);
    expect(SubmitProblemInput.safeParse({ ...ok, language: "ruby" }).success).toBe(false);
    expect(SubmitProblemInput.safeParse({ ...ok, code: "x".repeat(12_001) }).success).toBe(false);
    expect(SubmitProblemInput.safeParse({ ...ok, code: "   " }).success).toBe(false);
    expect(SubmitProblemInput.safeParse({ ...ok, browserRun: { passed: 7, total: 6 } }).success).toBe(false);
  });
  it("a progress write must change something", () => {
    expect(ProblemProgressInput.safeParse({ slug: "two-sum" }).success).toBe(false);
    expect(ProblemProgressInput.safeParse({ slug: "two-sum", notes: "" }).success).toBe(true);
    expect(ProblemProgressInput.safeParse({ slug: "two-sum", notes: "x".repeat(4001) }).success).toBe(false);
  });
});

describe("oneStatementPerLine", () => {
  it("breaks a test script at its statements, and nowhere inside brackets or text", () => {
    expect(oneStatementPerLine("const a = f(); a(1); return a")).toBe("const a = f();\na(1);\nreturn a");
    expect(oneStatementPerLine("for (let i = 0; i < 3; i++) { f(); await g(); } return 1")).toBe("for (let i = 0; i < 3; i++) { f(); await g(); }\nreturn 1");
    expect(oneStatementPerLine("return p('a; b')")).toBe("return p('a; b')");
  });
});
