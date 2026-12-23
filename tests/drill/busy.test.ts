import { describe, expect, it, vi } from "vitest";
import { runScripts } from "@/lib/drill/problem-runner";
import { runJsCases } from "@/lib/drill/sandbox";
import { verifiedTests } from "@/lib/ai/agents/challenge-writer";

/** F36 — every place stays taken, so no code runs at all. */
vi.mock("@/lib/drill/gate", () => ({ gate: () => async () => null }));

describe("when the sandbox has no room", () => {
  it("says the server is busy, and blames nobody's code", async () => {
    const run = await runScripts("const f = () => 1;", [{ name: "one", run: "return f();", expected: 1 }]);
    expect(run).toEqual({ results: [], passed: 0, total: 1, logs: [], error: "The server is busy, so your code didn't run. Try again in a moment." });
  });
  it("gives rapid prep nothing to grade", async () => {
    expect(await runJsCases("const f = () => 1;", "f", [{ args: [], expected: 1 }])).toBeNull();
  });
  it("never passes a generated test it couldn't check", async () => {
    const value = { functionName: "f", params: [{ name: "n", type: "int" }], returnType: "int", referenceJs: "const f = (n) => n;", tests: [{ args: ["1"], expected: "1" }] };
    expect((await verifiedTests(value as unknown as Parameters<typeof verifiedTests>[0])).keep).toEqual([]);
  });
});
