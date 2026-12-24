/** F26 on F36's engine — a rapid prep challenge as the judge Practice runs. */
import { describe, expect, it } from "vitest";
import { verifiedTests } from "@/lib/ai/agents/challenge-writer";
import { challengeJudge } from "@/lib/drill/judge";
import type { Signature } from "@/lib/domain/drill";

const sig: Signature = { functionName: "scaleBy", params: [{ name: "nums", type: "int[]" }, { name: "k", type: "int" }], returnType: "int[]" };
const tests = [
  { args: "[[1,2],3]", expected: "[3,6]" },
  { args: "[[2000000000],2]", expected: "[4000000000]" },
  { args: "[[1,2]]", expected: "[1]" },
];

describe("a generated challenge", () => {
  it("keeps only the tests its own language can hold", async () => {
    const value = { ...sig, tests, referenceJs: "const scaleBy = (nums, k) => nums.map((n) => n * k);" } as unknown as Parameters<typeof verifiedTests>[0];
    expect((await verifiedTests(value, "javascript")).keep).toEqual(tests.slice(0, 2));
    expect((await verifiedTests(value, "java")).keep).toEqual(tests.slice(0, 1));
  });
});

describe("challengeJudge", () => {
  it("keeps the signature, compares exactly, and shows each case by its parameters", () => {
    expect(challengeJudge(sig, tests, "java")).toEqual({
      signature: { kind: "function", name: "scaleBy", params: sig.params, returns: "int[]" },
      resultFrom: "return",
      match: "exact",
      cases: [{ args: [[1, 2], 3], expected: [3, 6], shown: "nums = [1,2], k = 3" }],
    });
  });
  it("drops what doesn't fit the signature in any language, and only 32-bit overflow by language", () => {
    expect(challengeJudge(sig, tests, "python").cases).toHaveLength(2);
    expect(challengeJudge(sig, tests, "cpp").cases).toHaveLength(1);
  });
});
