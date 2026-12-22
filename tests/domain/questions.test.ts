import { describe, expect, it } from "vitest";
import { assembleQuestions, toQuestionRows } from "@/lib/domain/questions";
import { QUESTION_TYPES, type GeneratedQuestion, type QuestionType } from "@/lib/ai/schemas/interview-questions";

const item = (type: QuestionType, n: number, over: Partial<GeneratedQuestion> = {}): GeneratedQuestion => ({
  type, requirement: "none", evidence: ["B1"], question: `${type} ${n}: where do you look first?`,
  whyTheyAsk: "The posting names it.", frame: ["Open here", "Hit this", "Land there"],
  checkpoints: ["Names the cause", "Gives one number", "States the result"],
  followUps: ["What if it happens again?", "Why that first?"], redFlag: "Answers with a definition only", ...over,
});
const COUNTS: Record<QuestionType, number> = { technical: 3, system_design: 2, behavioral: 3, situational: 1, culture: 1, gap: 2 };
const all = () => QUESTION_TYPES.flatMap((t) => Array.from({ length: COUNTS[t] }, (_, i) => item(t, i)));
const ids = { bullets: new Map([["B1", "u1"], ["B2", "u2"]]), requirements: new Map([["R1", "q1"], ["R2", "q2"]]) };

describe("assembleQuestions", () => {
  it("round-robins the families and flags the first four likely", () => {
    const out = assembleQuestions(all(), ids);
    expect(out).toHaveLength(12);
    expect(out.slice(0, 6).map((q) => q.type)).toEqual(["technical", "system_design", "behavioral", "situational", "gap", "culture"]);
    expect(out.flatMap((q, i) => (q.likely ? [i] : []))).toEqual([0, 1, 2, 3]);
    expect(out[6]).toMatchObject({ type: "technical", text: "technical 1: where do you look first?" });
  });

  it("maps refs to ids and leaks no ref or model field", () => {
    const [q, p] = assembleQuestions(
      [item("technical", 0, { evidence: ["B1", "B1", "B2"], requirement: "R2" }), item("technical", 1)], ids);
    expect(q.evidenceBulletIds).toEqual(["u1", "u2"]);
    expect(q.sourceRequirementId).toBe("q2");
    expect(p.sourceRequirementId).toBeNull();
    for (const k of ["question", "evidence", "requirement"]) expect(q).not.toHaveProperty(k);
  });

  it("drops a non-gap question with no real evidence, keeps a gap, and still flags four", () => {
    const families = all();
    families[0] = item("technical", 0, { evidence: ["B9"] });
    const gap = families.findIndex((q) => q.type === "gap");
    families[gap] = item("gap", 0, { evidence: [] });
    const out = assembleQuestions(families, ids);
    expect(out).toHaveLength(11);
    expect(out.filter((q) => q.type === "technical")).toHaveLength(2);
    expect(out.filter((q) => q.type === "gap")).toHaveLength(2);
    expect(out.filter((q) => q.likely)).toHaveLength(4);
  });
});

describe("toQuestionRows", () => {
  it("maps ordinal, checkpoints, follow-ups, red flag and the requirement id", () => {
    const [a, b] = assembleQuestions([item("technical", 0), item("technical", 1, { requirement: "R1" })], ids);
    const rows = toQuestionRows({ clerkUserId: "user_1", analysisId: "an1", questions: [a, b] });
    expect(rows[0]).toEqual({ clerkUserId: "user_1", analysisId: "an1", ordinal: 0, type: "technical", text: a.text, likely: true, whyTheyAsk: a.whyTheyAsk, frame: a.frame,
      evidenceBulletIds: ["u1"], sourceRequirementId: null, checkpoints: a.checkpoints, followUps: a.followUps, redFlag: a.redFlag });
    expect(rows[1]).toMatchObject({ ordinal: 1, sourceRequirementId: "q1" });
  });
});
