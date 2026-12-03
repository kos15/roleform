import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AnswerGradeSchema, parseStoredGrade } from "@/lib/ai/schemas/answer-grade";

const GRADE = { checkpoints: [{ reading: "Names the shard key early", met: true }, { reading: "No rebalancing plan", met: false }, { reading: "Names a hot-shard failure", met: true }],
  hits: ["Leads with the shard key"], misses: ["Say how you would rebalance"], factCorrections: [{ claim: "Postgres shards itself", correction: "Core Postgres does not shard; Citus or app-level routing does." }],
  unbackedClaims: ["I ran Citus in production"], followUp: "What happens when one tenant outgrows its shard?", tip: "Open with the shard key and why." };

describe("AnswerGradeSchema", () => {
  it("parses a full grade", () => expect(AnswerGradeSchema.safeParse(GRADE).success).toBe(true));
  it("exactly three readings", () => expect(AnswerGradeSchema.safeParse({ ...GRADE, checkpoints: GRADE.checkpoints.slice(0, 2) }).success).toBe(false));
  it("carries no number anywhere (N4/N16)", () => expect(JSON.stringify(z.toJSONSchema(AnswerGradeSchema))).not.toMatch(/"type":"(number|integer)"/));
  it("every key is required, nested ones too", () => {
    const js = z.toJSONSchema(AnswerGradeSchema) as any;
    expect([...js.required].sort()).toEqual(Object.keys(js.properties).sort());
    expect([...js.properties.checkpoints.items.required].sort()).toEqual(["met", "reading"]);
    expect([...js.properties.factCorrections.items.required].sort()).toEqual(["claim", "correction"]);
  });
  it("has nowhere to put a replacement claim", () => expect(Object.keys(AnswerGradeSchema.shape).sort()).toEqual(["checkpoints","factCorrections","followUp","hits","misses","tip","unbackedClaims"]));
  it("a stored grade carries its rubric; anything else is not rendered", () => {
    expect(parseStoredGrade({ ...GRADE, rubric: ["a","b","c"], rubricSource: "frame" })).not.toBeNull();
    expect(parseStoredGrade(GRADE)).toBeNull(); expect(parseStoredGrade("nope")).toBeNull();
  });
});
