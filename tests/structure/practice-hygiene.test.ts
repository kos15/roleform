import { describe, expect, it } from "vitest";
import { filesUnder, importsOf, sourceOf } from "./files";

const DIR = "app/(app)/analysis/[id]/prep/practice";
const FILES = [
  "lib/domain/practice.ts",
  "lib/db/queries/practice.ts",
  "app/actions/practice.ts",
  "lib/ai/services/grade.ts",
  "lib/ai/agents/answer-grader.ts",
  "lib/ai/prompts/answer-grader.ts",
  ...filesUnder(DIR),
];

describe("practice hygiene", () => {
  it("no console.* in practice code (N7)", () => {
    for (const f of FILES) expect(sourceOf(f), f).not.toMatch(/\bconsole\./);
  });
  it("practice client files never import the database", () => {
    for (const f of filesUnder(DIR).filter((f) => /^\s*["']use client/.test(sourceOf(f)))) {
      expect(importsOf(f).filter((s) => /lib\/db|supabase\/admin/.test(s)), f).toEqual([]);
    }
  });
});
