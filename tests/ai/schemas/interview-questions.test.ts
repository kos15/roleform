import { describe, expect, it } from "vitest";
import { z } from "zod";
import { InterviewQuestionSchema } from "@/lib/ai/schemas/interview-questions";

const base = { type: "technical", text: "How would you shard a table taking 50k writes/s?", likely: true, whyTheyAsk: "The posting names 50k writes/s.",
  frame: ["Name the shard key","Say how it rebalances","Name the failure mode"], evidenceBulletIds: ["b1"], sourceRequirementText: "",
  checkpoints: ["Names the shard key","Says how it rebalances","Names a failure mode"], followUps: ["What if one shard runs hot?"], redFlag: "Answers with a definition and no trade-off" };

describe("InterviewQuestionSchema", () => {
  it("accepts a full question", () => expect(InterviewQuestionSchema.safeParse(base).success).toBe(true));
  it("exactly three checkpoints, one to three follow-ups, a red flag", () => {
    expect(InterviewQuestionSchema.safeParse({ ...base, checkpoints: base.checkpoints.slice(0, 2) }).success).toBe(false);
    expect(InterviewQuestionSchema.safeParse({ ...base, followUps: [] }).success).toBe(false);
    expect(InterviewQuestionSchema.safeParse({ ...base, followUps: Array(4).fill("What if one shard runs hot?") }).success).toBe(false);
    const { redFlag: _r, ...noFlag } = base;
    expect(InterviewQuestionSchema.safeParse(noFlag).success).toBe(false);
  });
  it("rejects a too-short red flag or follow-up and an over-long checkpoint", () => {
    expect(InterviewQuestionSchema.safeParse({ ...base, redFlag: "Bluffing." }).success).toBe(false);
    expect(InterviewQuestionSchema.safeParse({ ...base, followUps: ["Why not?!?"].map((t) => t.slice(0, 9)) }).success).toBe(false);
    expect(InterviewQuestionSchema.safeParse({ ...base, checkpoints: ["N".repeat(141), "Says how it rebalances", "Names a failure mode"] }).success).toBe(false);
  });
  it("text allows a scenario up to 600 characters", () => {
    expect(InterviewQuestionSchema.safeParse({ ...base, text: "x".repeat(600) }).success).toBe(true);
    expect(InterviewQuestionSchema.safeParse({ ...base, text: "x".repeat(601) }).success).toBe(false);
  });
  it("every key is required (strict structured output)", () => {
    const js = z.toJSONSchema(InterviewQuestionSchema) as { properties: object; required: string[] };
    expect([...js.required].sort()).toEqual(Object.keys(js.properties).sort());
  });
});
