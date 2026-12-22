import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { generateObject } = vi.hoisted(() => ({ generateObject: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { aiRun: { create: vi.fn().mockResolvedValue({ id: "run1" }) } } }));
vi.mock("@/lib/services/features", () => ({ featureEnabled: vi.fn().mockResolvedValue(true) }));
vi.mock("ai", async (original) => ({ ...(await original<typeof import("ai")>()), generateObject }));

import { answerWriter, type AnswerWriterInput } from "@/lib/ai/agents/answer-writer";
import { generateAnswer } from "@/lib/ai/services/answer";

const input = (type: string): AnswerWriterInput => ({
  jobTitle: "Backend Engineer",
  company: "Acme",
  seniority: null,
  question: { type, text: "Tell me about a hard rollout.", whyTheyAsk: "w", frame: ["a"] },
  evidenceBullets: [],
  otherBullets: [],
  requirementText: null,
});
const out = (heading: string, body: string) => ({
  headline: "Lead with the decision and why it was hard.",
  sections: [{ heading, body }],
  resumeHooks: [],
  keyConcepts: ["Rollout", "Risk"],
});
const clean = out("The hard decision", "Say what you tried first and name the decision you owned.");
const claim = "I led a team of twelve through the rollout.";

beforeEach(() => generateObject.mockReset());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("answerWriter verify", () => {
  it.each(["behavioral", "situational", "system_design", "technical", "culture", "gap"])("rejects a claim in a %s headline or section, without quoting it", async (type) => {
    for (const bad of [out("The beat", claim), out("How I led it", "Say what the beat must contain."), { ...clean, headline: "I led a team of twelve through it and it held." }]) {
      const problem = await answerWriter.verify!(bad, input(type));
      expect(problem).toEqual(expect.any(String));
      expect(problem).not.toContain("twelve");
      expect(problem).toContain("resumeHooks");
      expect(problem).toMatch(bad.headline === clean.headline ? /^Section 1 / : /^The headline /);
    }
    expect(await answerWriter.verify!(clean, input(type))).toBeNull();
  });
});

describe("generateAnswer with the Jev checker skipped", () => {
  const run = () => generateAnswer({ ...input("behavioral"), clerkUserId: "u", analysisId: "a" });
  const answered = (value: object) => ({ object: value, usage: { inputTokens: 1, outputTokens: 1 } });
  const bad = out("The beat", claim);

  it("retries a claim in a section body and returns the clean rewrite", async () => {
    vi.stubEnv("TYPESAFE_API_KEY", "");
    generateObject.mockResolvedValueOnce(answered(bad)).mockResolvedValueOnce(answered(clean));
    const r = await run();
    expect(generateObject).toHaveBeenCalledTimes(2);
    expect(r.ok && r.value.answer.sections).toEqual(clean.sections);
  });

  it("never returns it when the rewrite claims too", async () => {
    vi.stubEnv("TYPESAFE_API_KEY", "");
    generateObject.mockResolvedValue(answered(bad));
    expect((await run()).ok).toBe(false);
    expect(generateObject).toHaveBeenCalledTimes(2);
  });

  it("sends headings to the checker", async () => {
    vi.stubEnv("TYPESAFE_API_KEY", "test-key");
    const fetch = vi.fn().mockRejectedValue(new Error("no network"));
    vi.stubGlobal("fetch", fetch);
    generateObject.mockResolvedValue(answered(clean));
    await run();
    expect(String(fetch.mock.calls[0][1].body)).toContain("The hard decision");
  });
});
