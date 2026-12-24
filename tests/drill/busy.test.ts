import { describe, expect, it, vi } from "vitest";
import { runScripts } from "@/lib/drill/problem-runner";
import { runJsCases } from "@/lib/drill/sandbox";
import { verifiedTests } from "@/lib/ai/agents/challenge-writer";
import { generateChallenge } from "@/lib/ai/services/drill";

/** F36 — every place stays taken, so no code runs at all. */
vi.mock("@/lib/drill/gate", () => ({ gate: () => async () => null }));

const value = { functionName: "f", params: [{ name: "n", type: "int" }], returnType: "int", referenceJs: "const f = (n) => n;", tests: [{ args: ["1"], expected: "1" }] };
/** The writer's own check passed; there was no room for the one after it. */
vi.mock("@/lib/ai/agents/define", async (original) => ({ ...(await original<object>()), runAgent: async () => ({ ok: true, value: { value, aiRunId: "run" } }) }));

describe("when the sandbox has no room", () => {
  it("says the server is busy, and blames nobody's code", async () => {
    const run = await runScripts("const f = () => 1;", [{ name: "one", run: "return f();", expected: 1 }]);
    expect(run).toEqual({ results: [], passed: 0, total: 1, logs: [], error: "The server is busy, so your code didn't run. Try again in a moment." });
  });
  it("gives rapid prep nothing to grade", async () => {
    expect(await runJsCases("const f = () => 1;", "f", [{ args: [], expected: 1 }])).toBeNull();
  });
  it("never passes a generated test it couldn't check", async () => {
    expect((await verifiedTests(value as unknown as Parameters<typeof verifiedTests>[0], "java")).keep).toEqual([]);
  });
  it("hands over no challenge without its tests, so nothing is stored or counted", async () => {
    const made = await generateChallenge({ clerkUserId: "u", analysisId: "a", role: { title: "Engineer", seniority: null }, topics: [], difficulty: "easy", language: "javascript" });
    expect(made).toMatchObject({ ok: false, error: { code: "upstream_failed", message: "The server is busy, so your challenge couldn't be checked. Try again in a moment." } });
  });
});
