import { describe, expect, it } from "vitest";
import { z } from "zod";
import { generatedAnswerSchema } from "@/lib/ai/schemas/question-answer";

const answer = (bullet: string) => ({
  headline: "Measure first, then split the bundle by route.",
  sections: Array.from({ length: 3 }, (_, i) => ({ heading: `Beat ${i}`, body: "x".repeat(80) })),
  resumeHooks: [{ bullet, useIt: "Bring up the checkout rebuild as the worked example here." }],
  keyConcepts: ["Code splitting", "Caching"],
});

describe("generatedAnswerSchema", () => {
  const json = z.toJSONSchema(generatedAnswerSchema(["B1", "B2"])) as {
    properties: Record<string, unknown>;
    required: string[];
  };

  it("has no followUps and requires every key", () => {
    expect(Object.keys(json.properties)).toEqual(["headline", "sections", "resumeHooks", "keyConcepts"]);
    expect(json.required).toEqual(Object.keys(json.properties));
  });

  it("a hook can only cite a ref it was given", () => {
    const schema = generatedAnswerSchema(["B1", "B2"]);
    expect(schema.safeParse(answer("B2")).success).toBe(true);
    expect(schema.safeParse(answer("B3")).success).toBe(false);
  });

  it("with no bullets the ref is any string, and the service drops it", () => {
    expect(generatedAnswerSchema([]).safeParse(answer("anything")).success).toBe(true);
  });
});
