import { asSchema } from "ai";
import { describe, expect, it, vi } from "vitest";

const { runAgent } = vi.hoisted(() => ({ runAgent: vi.fn() }));
vi.mock("@/lib/ai/agents/define", async (original) => ({ ...(await original<typeof import("@/lib/ai/agents/define")>()), runAgent }));

import { generatedChallengeSchema, StoredChallengeSchema } from "@/lib/ai/schemas/drill";
import { generateChallenge } from "@/lib/ai/services/drill";

const required = async (language: "javascript" | "python") => {
  const json = (await asSchema(generatedChallengeSchema(["Arrays"], language)).jsonSchema) as { properties: object; required: string[] };
  return { properties: Object.keys(json.properties), required: json.required };
};

const written = {
  topic: "Arrays",
  title: "Sum of a shift",
  statement: "Given `nums`, the integer readings of one shift, return their sum. An empty shift sums to zero.",
  constraints: ["0 <= nums.length <= 100"],
  examples: [{ input: "[1,2]", output: "3", explanation: "1 + 2" }],
  functionName: "sumShift",
  params: [{ name: "nums", type: "int[]" }],
  returnType: "int",
  tests: ["[]|0", "[1]|1", "[1,2]|3", "[2,2]|4", "[-1,1]|0"].map((t) => {
    const [nums, expected] = t.split("|");
    return { args: `[${nums}]`, expected };
  }),
  hints: ["Keep a running total.", "Walk the list once.", "Add each value to the total."],
  approach: "Walk the list once and add each value to a running total that starts at zero.",
  optimalTime: "O(n)",
  optimalSpace: "O(1)",
  referenceJs: "function sumShift(nums) { let s = 0; for (const n of nums) s += n; return s; }",
};

describe("generatedChallengeSchema", () => {
  it("asks for no second solution in JavaScript, and requires one in Python", async () => {
    const js = await required("javascript");
    expect(js.properties).not.toContain("solution");
    expect(js.properties).toContain("referenceJs");
    expect((await required("python")).required).toContain("solution");
  });
  it("a JavaScript challenge is stored with the reference as its solution", async () => {
    runAgent.mockResolvedValue({ ok: true, value: { value: generatedChallengeSchema(["Arrays"], "javascript").parse(written), aiRunId: "run1" } });
    const r = await generateChallenge({
      clerkUserId: "u", analysisId: "a", role: { title: "Backend Engineer", seniority: null },
      topics: [{ label: "Arrays", necessity: "required", status: "absent" }], difficulty: "easy", language: "javascript",
    });
    if (!r.ok) throw new Error("expected ok");
    const stored = StoredChallengeSchema.parse(r.value.challenge);
    expect(stored.solution).toBe(stored.referenceJs);
  });
});
