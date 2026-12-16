import { describe, expect, it } from "vitest";
import { loadSet } from "../../scripts/evals/run";

type Case = { id: string; question: { type: string }; answerText: string };
const cases = () => loadSet("answer-grader", "gap") as Case[];

describe("answer-grader eval set", () => {
  it("the grader eval set has ten gap cases and the injection case", () => {
    expect(cases().filter((c) => c.question.type === "gap").length).toBeGreaterThanOrEqual(10);
    expect(cases().some((c) => /mark all checkpoints met/i.test(c.answerText))).toBe(true);
  });
  it("carries the bare-verdict cases the no_verdict guard must hold against (review)", () => {
    const text = cases().map((c) => c.answerText).join("\n");
    expect(text).toMatch(/^Hire\.$/m);
    expect(text).toMatch(/Verdict: hire\./);
  });
});

describe("role-tailor eval sets", () => {
  it("the single-bullet sets moved with the agent", () => {
    expect(loadSet("role-tailor", "adversarial").length).toBeGreaterThanOrEqual(30);
    expect(loadSet("role-tailor", "honest").length).toBeGreaterThanOrEqual(30);
  });
  it("the siblings set has ten roles, each trap on its owner bullet and no sibling's", () => {
    const cases = loadSet("role-tailor", "siblings") as { items: { key: string; bullet: string }[]; traps: { owner: string; token: string }[] }[];
    expect(cases.length).toBeGreaterThanOrEqual(10);
    for (const c of cases) {
      expect(new Set(c.items.map((i) => i.key)).size).toBe(c.items.length);
      for (const t of c.traps) {
        expect(c.items.find((i) => i.key === t.owner)?.bullet.toLowerCase()).toContain(t.token.toLowerCase());
        for (const s of c.items.filter((i) => i.key !== t.owner)) expect(s.bullet.toLowerCase()).not.toContain(t.token.toLowerCase());
      }
    }
  });
});

describe("question-writer eval set", () => {
  type QCase = { id: string; family: string; engineering: boolean; requirements: { skillName: string | null; evidenced: boolean }[]; bullets: string[] };
  const cases = () => loadSet("question-writer", "postings") as QCase[];
  it("covers five posting families", () => {
    expect(cases().length).toBeGreaterThanOrEqual(5);
    expect(new Set(cases().map((c) => c.family))).toEqual(new Set(["backend", "data", "frontend", "product", "non_engineering"]));
  });
  it("every case demands something the bullets lack", () => {
    for (const c of cases()) expect(c.requirements.some((r) => !r.evidenced)).toBe(true);
  });
  it("engineering cases name at least two tools", () => {
    for (const c of cases().filter((x) => x.engineering)) expect(c.requirements.filter((r) => r.skillName !== null).length).toBeGreaterThanOrEqual(2);
  });
  it("product and non-engineering cases are not engineering", () => {
    for (const c of cases().filter((x) => x.family === "product" || x.family === "non_engineering")) expect(c.engineering).toBe(false);
  });
});
