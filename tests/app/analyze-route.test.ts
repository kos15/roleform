import { beforeEach, describe, expect, it, vi } from "vitest";

const after = vi.hoisted(() => vi.fn());
const runAnalysis = vi.hoisted(() => vi.fn());
const runLazyStage = vi.hoisted(() => vi.fn());
const getAnalysis = vi.hoisted(() => vi.fn());
const checkTokenAllowance = vi.hoisted(() => vi.fn());
const getLazyStageRows = vi.hoisted(() => vi.fn());
const learningHasGaps = vi.hoisted(() => vi.fn());

vi.mock("next/server", () => ({ after }));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn().mockResolvedValue({ userId: "user_1" }) }));
vi.mock("@/lib/services/pipeline/run-analysis", () => ({ runAnalysis }));
vi.mock("@/lib/services/pipeline/lazy-stages", () => ({ runLazyStage, learningHasGaps }));
vi.mock("@/lib/db/queries/analysis", () => ({ getAnalysis, getLazyStageRows }));
const checkNotSuspended = vi.hoisted(() => vi.fn());
vi.mock("@/lib/services/auth", () => ({ checkTokenAllowance, checkNotSuspended }));
vi.mock("@/lib/db", () => ({ db: { analysis: { updateMany: vi.fn() } } }));

import { POST } from "@/app/api/analyze/[id]/route";

const READY = {
  id: "a1", status: "ready", queuedAt: null, runningAt: null,
  prepGeneratedAt: null, prepFailedAt: null, learningGeneratedAt: null, learningFailedAt: null,
};
const post = (qs: string) =>
  POST(new Request(`https://x.test/api/analyze/a1${qs}`, { method: "POST" }), { params: Promise.resolve({ id: "a1" }) });

const done = Promise.resolve("generated");

beforeEach(() => {
  vi.clearAllMocks();
  getAnalysis.mockResolvedValue({ ...READY });
  checkTokenAllowance.mockResolvedValue({ ok: true, value: null });
  runLazyStage.mockResolvedValue({ outcome: "started", done });
  checkNotSuspended.mockResolvedValue({ ok: true, value: null });
  getLazyStageRows.mockResolvedValue({ questions: false, learningPlan: false });
  learningHasGaps.mockResolvedValue(true);
});

describe("POST /api/analyze/[id]?stage=", () => {
  it("rejects an unknown stage", async () => {
    expect((await post("?stage=bogus")).status).toBe(400);
    expect(runLazyStage).not.toHaveBeenCalled();
  });

  it("starts prep: meters it, claims it, hands the work to after()", async () => {
    const res = await post("?stage=prep");
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ outcome: "started" });
    expect(checkTokenAllowance).toHaveBeenCalledWith("user_1", "prep", 6_000);
    expect(runLazyStage).toHaveBeenCalledWith({ clerkUserId: "user_1", analysisId: "a1", stage: "prep", retry: false });
    expect(after).toHaveBeenCalledWith(done);
  });

  it("learning carries prep's estimate only while prep is unsettled", async () => {
    await post("?stage=learning");
    expect(checkTokenAllowance).toHaveBeenLastCalledWith("user_1", "learning", 8_400);
    getAnalysis.mockResolvedValue({ ...READY, prepFailedAt: new Date() });
    await post("?stage=learning");
    expect(checkTokenAllowance).toHaveBeenLastCalledWith("user_1", "learning", 2_400);
  });

  it("a generated stage answers without metering or running", async () => {
    getAnalysis.mockResolvedValue({ ...READY, learningGeneratedAt: new Date() });
    const res = await post("?stage=learning");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ outcome: "generated" });
    expect(checkTokenAllowance).not.toHaveBeenCalled();
    expect(runLazyStage).not.toHaveBeenCalled();
  });

  it("a failed stage waits for an explicit retry", async () => {
    getAnalysis.mockResolvedValue({ ...READY, prepFailedAt: new Date(Date.now() - 60_000) });
    const res = await post("?stage=prep");
    expect(await res.json()).toEqual({ outcome: "failed" });
    expect(runLazyStage).not.toHaveBeenCalled();
    await post("?stage=prep&retry=1");
    expect(runLazyStage).toHaveBeenCalledWith(expect.objectContaining({ stage: "prep", retry: true }));
  });

  it("a retry inside the cooldown is a 429 and nothing is metered or run", async () => {
    getAnalysis.mockResolvedValue({ ...READY, prepFailedAt: new Date(Date.now() - 5_000) });
    const res = await post("?stage=prep&retry=1");
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "Give it a moment before trying again." });
    expect(checkTokenAllowance).not.toHaveBeenCalled();
    expect(runLazyStage).not.toHaveBeenCalled();
  });

  it("a retry past the cooldown runs", async () => {
    getAnalysis.mockResolvedValue({ ...READY, learningFailedAt: new Date(Date.now() - 11_000), prepFailedAt: new Date() });
    expect((await post("?stage=learning&retry=1")).status).toBe(202);
    expect(runLazyStage).toHaveBeenCalledWith(expect.objectContaining({ stage: "learning", retry: true }));
  });

  it("learning with no gap to plan and prep settled makes no model call, so the meter is skipped", async () => {
    getAnalysis.mockResolvedValue({ ...READY, prepGeneratedAt: new Date() });
    learningHasGaps.mockResolvedValue(false);
    const res = await post("?stage=learning");
    expect(res.status).toBe(202);
    expect(checkTokenAllowance).not.toHaveBeenCalled();
    expect(checkNotSuspended).toHaveBeenCalled();
    expect(runLazyStage).toHaveBeenCalled();
  });

  it("no gaps is still metered while prep would run, and suspension still applies", async () => {
    learningHasGaps.mockResolvedValue(false);
    await post("?stage=learning");
    expect(checkTokenAllowance).toHaveBeenCalledWith("user_1", "learning", 8_400);
    getAnalysis.mockResolvedValue({ ...READY, prepGeneratedAt: new Date() });
    checkNotSuspended.mockResolvedValue({ ok: false, error: { code: "quota_exhausted", message: "s" } });
    expect((await post("?stage=learning")).status).toBe(402);
  });

  it("a gap to plan (evidenced but unquantified counts) is metered even with prep settled", async () => {
    getAnalysis.mockResolvedValue({ ...READY, prepGeneratedAt: new Date() });
    learningHasGaps.mockResolvedValue(true);
    await post("?stage=learning");
    expect(learningHasGaps).toHaveBeenCalledWith("user_1", "a1");
    expect(checkTokenAllowance).toHaveBeenCalledWith("user_1", "learning", 2_400);
  });

  it("prep rows an old-code run wrote count as settled prep", async () => {
    getLazyStageRows.mockResolvedValue({ questions: true, learningPlan: false });
    await post("?stage=learning");
    expect(checkTokenAllowance).toHaveBeenLastCalledWith("user_1", "learning", 2_400);
  });

  it("a refused meter is a 402 and nothing runs", async () => {
    checkTokenAllowance.mockResolvedValue({ ok: false, error: { code: "token_wall", message: "m" } });
    expect((await post("?stage=prep")).status).toBe(402);
    expect(runLazyStage).not.toHaveBeenCalled();
  });

  it("a suspended member is refused before the meter and any claim", async () => {
    checkNotSuspended.mockResolvedValue({
      ok: false,
      error: { code: "quota_exhausted", message: "Generation is suspended on your account." },
    });
    const res = await post("?stage=prep");
    expect(res.status).toBe(402);
    expect((await res.json()).error.message).toContain("Generation is suspended");
    expect(checkTokenAllowance).not.toHaveBeenCalled();
    expect(runLazyStage).not.toHaveBeenCalled();
  });

  it("a live claim is followed, never metered or run", async () => {
    getAnalysis.mockResolvedValue({ ...READY, runningAt: new Date() });
    const res = await post("?stage=prep");
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ outcome: "following" });
    expect(checkTokenAllowance).not.toHaveBeenCalled();
    expect(runLazyStage).not.toHaveBeenCalled();
  });

  it("?resume=1 on a ready analysis is only the done line", async () => {
    const res = await post("?resume=1");
    expect(await res.text()).toBe('{"stage":"preparing","state":"done","progressPct":100}\n');
    expect(runAnalysis).not.toHaveBeenCalled();
    expect(runLazyStage).not.toHaveBeenCalled();
  });

  it("an analysis that is not ready cannot draw a stage", async () => {
    getAnalysis.mockResolvedValue({ ...READY, status: "parsing" });
    expect((await post("?stage=prep")).status).toBe(409);
  });
});
