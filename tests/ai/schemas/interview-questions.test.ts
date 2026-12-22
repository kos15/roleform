import { describe, expect, it } from "vitest";
import { z } from "zod";
import { interviewQuestionsSchema, type QuestionType } from "@/lib/ai/schemas/interview-questions";

const mix: Record<QuestionType, number> = { technical: 3, system_design: 2, behavioral: 3, situational: 1, culture: 1, gap: 2 };
const refs = { bulletRefs: ["B1", "B2"], requirementRefs: ["R1", "R2"] };
const base = { type: "technical", requirement: "R1", evidence: ["B1"], question: "Where do you look first?", whyTheyAsk: "The posting names it.",
  frame: ["Name the shard key", "Say how it rebalances", "Name the failure mode"],
  checkpoints: ["Names the shard key", "Says how it rebalances", "Names a failure mode"],
  followUps: ["What if one shard runs hot?", "Why that key and not another?"], redFlag: "Answers with a definition and no trade-off" };
const schema = interviewQuestionsSchema({ mix, ...refs });
const twelve = (over: object = {}) => ({ questions: [{ ...base, ...over }, ...Array(11).fill(base)] });
const ok = (over: object) => schema.safeParse(twelve(over)).success;

describe("interviewQuestionsSchema", () => {
  it("takes exactly twelve", () => {
    expect(schema.safeParse(twelve()).success).toBe(true);
    expect(schema.safeParse({ questions: Array(11).fill(base) }).success).toBe(false);
    expect(schema.safeParse({ questions: Array(13).fill(base) }).success).toBe(false);
  });
  it("a type with a count of zero is not in the enum", () => {
    const s = interviewQuestionsSchema({ mix: { ...mix, system_design: 0, technical: 5 }, ...refs });
    expect(s.safeParse(twelve({ type: "system_design" })).success).toBe(false);
    expect(s.safeParse(twelve()).success).toBe(true);
  });
  it("only known refs, or none for the requirement; evidence may be empty", () => {
    expect(ok({ evidence: ["B99"] })).toBe(false);
    expect(ok({ requirement: "R99" })).toBe(false);
    expect(ok({ requirement: "none" })).toBe(true);
    expect(ok({ evidence: [] })).toBe(true);
  });
  it("still builds with no requirements and no bullets", () => {
    const s = interviewQuestionsSchema({ mix, bulletRefs: [], requirementRefs: [] });
    expect(s.safeParse(twelve()).success).toBe(false);
    const bare = { ...base, requirement: "none", evidence: [] };
    expect(s.safeParse({ questions: Array(12).fill(bare) }).success).toBe(true);
  });
  it("three checkpoints, exactly two follow-ups, a bounded red flag", () => {
    expect(ok({ checkpoints: base.checkpoints.slice(0, 2) })).toBe(false);
    expect(ok({ followUps: base.followUps.slice(0, 1) })).toBe(false);
    expect(ok({ followUps: [...base.followUps, base.followUps[0]] })).toBe(false);
    expect(ok({ redFlag: "Bluffing." })).toBe(false);
    expect(ok({ redFlag: "N".repeat(201) })).toBe(false);
    expect(ok({ checkpoints: ["N".repeat(141), "Says how it rebalances", "Names a failure mode"] })).toBe(false);
  });
  it("every key is required (strict structured output) and none carries a description", () => {
    const js = z.toJSONSchema(schema) as unknown as { properties: { questions: { items: { properties: object; required: string[] } } } };
    const items = js.properties.questions.items;
    expect([...items.required].sort()).toEqual(Object.keys(items.properties).sort());
    expect(JSON.stringify(js)).not.toContain('"description"');
  });
});
