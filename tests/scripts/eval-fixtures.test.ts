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
