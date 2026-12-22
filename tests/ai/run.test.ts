import { beforeEach, describe, expect, it, vi } from "vitest";
import { NoObjectGeneratedError } from "ai";
import { z } from "zod";

const { generateObject, create } = vi.hoisted(() => ({ generateObject: vi.fn(), create: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { aiRun: { create } } }));
vi.mock("ai", async (original) => ({ ...(await original<typeof import("ai")>()), generateObject }));

import { runStructured } from "@/lib/ai/openai/run";
import { runAgent } from "@/lib/ai/agents/define";
import { questionWriter, type QuestionWriterInput } from "@/lib/ai/agents/question-writer";

const answer = (n: number) => ({ object: { n }, usage: { inputTokens: 10, outputTokens: 5 } });
const run = (extra: { verify?: (v: { n: number }) => string | null; worse?: (a: { n: number }, b: { n: number }) => boolean }) =>
  runStructured({
    purpose: "t", promptVersion: "t@1", model: "writer", schema: z.object({ n: z.number() }), system: "s", prompt: "p",
    reasoningEffort: "low", clerkUserId: "u", maxOutputTokens: 100, retries: 1,
    prefer: (v) => (v.n < 10 ? "Sound like a person." : null),
    ...extra,
  });

beforeEach(() => {
  generateObject.mockReset();
  create.mockReset().mockResolvedValue({ id: "run1" });
});

describe("prefer: one soft rewrite that can never fail the stage", () => {
  it("objects once: two calls, the correction is sent, the second value wins", async () => {
    generateObject.mockResolvedValueOnce(answer(1)).mockResolvedValueOnce(answer(11));
    const r = await run({});
    expect(generateObject).toHaveBeenCalledTimes(2);
    expect(generateObject.mock.calls[1][0].prompt).toContain("Sound like a person.");
    expect(r.ok && r.value.value).toEqual({ n: 11 });
  });

  it("objects twice: the second value is returned", async () => {
    generateObject.mockResolvedValueOnce(answer(1)).mockResolvedValueOnce(answer(2));
    const r = await run({});
    expect(generateObject).toHaveBeenCalledTimes(2);
    expect(r.ok && r.value.value).toEqual({ n: 2 });
  });

  it("the rewrite throws: the first value is kept, one ai_runs row", async () => {
    generateObject.mockResolvedValueOnce(answer(1)).mockRejectedValueOnce(new Error("bad shape"));
    const r = await run({});
    expect(r.ok && r.value.value).toEqual({ n: 1 });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("verify rejects the rewrite: the first value is kept, both attempts counted", async () => {
    generateObject.mockResolvedValueOnce(answer(1)).mockResolvedValueOnce(answer(2));
    const r = await run({ verify: (v) => (v.n === 2 ? "no" : null) });
    expect(r.ok && r.value.value).toEqual({ n: 1 });
    expect(r.ok && r.value.inputTokens).toBe(20);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("verify failing twice still returns an error", async () => {
    generateObject.mockResolvedValue(answer(1));
    expect((await run({ verify: () => "no" })).ok).toBe(false);
  });
});

describe("worse: a rewrite that lost ground is dropped", () => {
  it("settles on the first value when the rewrite is worse", async () => {
    generateObject.mockResolvedValueOnce(answer(5)).mockResolvedValueOnce(answer(2));
    const r = await run({ worse: (rewrite, first) => rewrite.n < first.n });
    expect(r.ok && r.value.value).toEqual({ n: 5 });
    expect(r.ok && r.value.inputTokens).toBe(20);
    expect(create).toHaveBeenCalledTimes(1);
  });
});

describe("recording and metering", () => {
  it("a failing ai_runs write throws and never calls the model again", async () => {
    generateObject.mockResolvedValue(answer(11));
    create.mockRejectedValue(new Error("db down"));
    await expect(run({})).rejects.toThrow("db down");
    expect(generateObject).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
  });

  const unparsed = () =>
    new NoObjectGeneratedError({
      finishReason: "length",
      response: { id: "r", timestamp: new Date(0), modelId: "m" },
      usage: {
        inputTokens: 30,
        outputTokens: 7,
        totalTokens: 37,
        inputTokenDetails: { noCacheTokens: 26, cacheReadTokens: 4, cacheWriteTokens: 0 },
        outputTokenDetails: { textTokens: 7, reasoningTokens: 0 },
      },
    });

  it("an attempt that failed the schema is metered", async () => {
    generateObject.mockResolvedValueOnce(answer(1)).mockRejectedValueOnce(unparsed());
    const r = await run({});
    expect(r.ok && r.value.value).toEqual({ n: 1 });
    expect(r.ok && r.value).toMatchObject({ inputTokens: 40, outputTokens: 12, cachedInputTokens: 4 });
    expect(create.mock.calls[0][0].data).toMatchObject({ inputTokens: 40, outputTokens: 12, cachedInputTokens: 4 });
  });

  it("both attempts failing the schema are summed once each", async () => {
    generateObject.mockRejectedValueOnce(unparsed()).mockRejectedValueOnce(unparsed());
    expect((await run({})).ok).toBe(false);
    expect(create.mock.calls[0][0].data).toMatchObject({ inputTokens: 60, outputTokens: 14 });
  });
});

describe("question writer: which of two drafts is kept", () => {
  const mix = { technical: 12, system_design: 0, behavioral: 0, situational: 0, culture: 0, gap: 0 };
  const input: QuestionWriterInput = {
    jobTitle: "T", company: "", seniority: null, mix, requirements: [],
    bullets: [{ id: "b1", text: "x", scope: "work", scopeRef: "work.0", skillNames: [], recencyMonths: 1 }],
    absentRequirementIds: [],
  };
  const openers = ["Where", "Why", "When", "Who", "What", "Which", "How", "Walk", "Say", "Pick", "Show", "Sketch"];
  const draft = (question: (i: number) => string, evidence: (i: number) => string[] = () => ["B1"]) => ({
    questions: openers.map((o, i) => ({
      type: "technical", requirement: "none", evidence: evidence(i), question: question(i),
      whyTheyAsk: "w", frame: [], checkpoints: [], followUps: [], redFlag: "r",
    })),
  });
  const spoken = (i: number) => `${openers[i]} do you start here?`;
  const stiff = (i: number) => (i < 3 ? `${openers[i]}, how would you ensure quality?` : spoken(i));
  const wrap = (value: unknown) => ({ object: value, usage: { inputTokens: 10, outputTokens: 5 } });
  const kept = async (first: unknown, rewrite: unknown) => {
    generateObject.mockResolvedValueOnce(wrap(first)).mockResolvedValueOnce(wrap(rewrite));
    const r = await runAgent(questionWriter, input, { clerkUserId: "u" });
    expect(generateObject).toHaveBeenCalledTimes(2);
    return r.ok ? r.value.value : null;
  };

  it("keeps the first when the rewrite reads well but lost evidence", async () => {
    const first = draft(stiff);
    expect(await kept(first, draft(spoken, (i) => (i < 4 ? [] : ["B1"])))).toEqual(first);
  });

  it("returns a rewrite that is merely still stiff", async () => {
    const rewrite = draft(stiff);
    expect(await kept(draft((i) => stiff(i)), rewrite)).toBe(rewrite);
  });

  it("on an evidence tie, keeps whichever is nearer the mix", async () => {
    const first = draft(stiff);
    const offMix = draft(spoken);
    offMix.questions[0].type = "gap";
    expect(await kept(first, offMix)).toEqual(first);
  });
});
