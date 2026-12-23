import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  problemSubmission: { create: vi.fn() },
  problemProgress: { upsert: vi.fn() },
}));
const auth = vi.hoisted(() => ({ requireUser: vi.fn() }));
const features = vi.hoisted(() => ({ requireFeature: vi.fn() }));
const rl = vi.hoisted(() => ({ rateLimit: vi.fn() }));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/services/auth", () => auth);
vi.mock("@/lib/services/features", () => features);
vi.mock("@/lib/services/rate-limit", () => ({ rateLimit: rl.rateLimit, LIMITS: { problemRun: { limit: 300, windowSeconds: 3600 } } }));

import { growthInputs, openProblemSolution, runProblem, setProblemProgress, submitProblem } from "@/app/actions/problems";
import { findProblem } from "@/lib/drill/library";

const answer = findProblem("two-sum")!.solutions.javascript!;
const total = findProblem("two-sum")!.scripts.length;

beforeEach(() => {
  vi.resetAllMocks();
  auth.requireUser.mockResolvedValue({ ok: true, value: "user_1" });
  features.requireFeature.mockResolvedValue({ ok: true, value: true });
  rl.rateLimit.mockReturnValue({ allowed: true, remaining: 1, retryAfterSeconds: 0 });
  db.problemSubmission.create.mockResolvedValue({ id: "s1", createdAt: new Date("2026-12-22T10:00:00Z") });
});

describe("practice library actions", () => {
  it("run tries the sample cases and records nothing", async () => {
    const r = await runProblem({ slug: "two-sum", code: answer });
    expect(r.ok && [r.value.passed, r.value.total]).toEqual([3, 3]);
    expect(db.problemSubmission.create).not.toHaveBeenCalled();
  });
  it("submit runs every case and stores what the sandbox counted, not what the browser said", async () => {
    const r = await submitProblem({ slug: "two-sum", language: "javascript", code: "function twoSum() { return [0, 1]; }", secondsUsed: 90, browserRun: { passed: total, total } });
    const { data } = db.problemSubmission.create.mock.calls[0][0];
    expect(data).toMatchObject({ clerkUserId: "user_1", slug: "two-sum", language: "javascript", total, secondsUsed: 90 });
    expect(data.passed).toBeLessThan(total);
    expect(r.ok && r.value.submission?.passed).toBe(data.passed);
  });
  it("a file that will not load says why and is not recorded", async () => {
    const r = await submitProblem({ slug: "two-sum", language: "javascript", code: "function (" });
    expect(db.problemSubmission.create).not.toHaveBeenCalled();
    expect(r.ok && r.value.submission).toBeNull();
    expect(r.ok && r.value.run?.error).toMatch(/SyntaxError/);
  });
  it.each(["python", "java", "cpp"] as const)("%s takes the browser's counts, but only for the whole set", async (language) => {
    const submit = (browserRun?: { passed: number; total: number }) => submitProblem({ slug: "two-sum", language, code: "x", browserRun });
    expect((await submit({ passed: 3, total: 3 })).ok).toBe(false);
    expect((await submit()).ok).toBe(false);
    expect(db.problemSubmission.create).not.toHaveBeenCalled();
    expect((await submit({ passed: 2, total })).ok).toBe(true);
    expect(db.problemSubmission.create.mock.calls[0][0].data).toMatchObject({ language, passed: 2, total });
  });
  it("runs a problem with nodes, whose helpers load before the code", async () => {
    const list = findProblem("reverse-linked-list")!;
    const r = await submitProblem({ slug: list.slug, language: "javascript", code: list.solutions.javascript });
    expect(r.ok && [r.value.submission?.passed, r.value.run?.error]).toEqual([list.scripts.length, null]);
  });
  it("hands out growing inputs without the class they show, which is the answer", async () => {
    const r = await growthInputs("two-sum");
    if (!r.ok) throw new Error("refused");
    expect(Object.keys(r.value)).toEqual(["size", "sizes"]);
    expect(r.value.sizes.map((s) => s.n)).toEqual([8, 16, 32, 64, 128, 256]);
    expect(r.value.sizes[0].args).toHaveLength(2);
  });
  it("growing inputs stop at a problem without them, the switch and the limit", async () => {
    expect((await growthInputs("debounce")).ok).toBe(false);
    features.requireFeature.mockResolvedValueOnce({ ok: false, error: { code: "feature_off", message: "off" } });
    expect((await growthInputs("two-sum")).ok).toBe(false);
    rl.rateLimit.mockReturnValueOnce({ allowed: false, remaining: 0, retryAfterSeconds: 9 });
    expect((await growthInputs("two-sum")).ok).toBe(false);
  });
  it("refuses a language the problem does not have, and an unknown problem", async () => {
    expect((await submitProblem({ slug: "debounce", language: "java", code: "x", browserRun: { passed: 1, total: 5 } })).ok).toBe(false);
    for (const r of [await runProblem({ slug: "nope", code: "x" }), await openProblemSolution("nope"), await setProblemProgress({ slug: "nope", bookmarked: true })]) expect(r.ok).toBe(false);
    expect(db.problemProgress.upsert).not.toHaveBeenCalled();
  });
  it("stops at the switch, the session and the limit before running anything", async () => {
    features.requireFeature.mockResolvedValueOnce({ ok: false, error: { code: "feature_off", message: "off" } });
    expect((await runProblem({ slug: "two-sum", code: answer })).ok).toBe(false);
    auth.requireUser.mockResolvedValueOnce({ ok: false, error: { code: "unauthorized", message: "no" } });
    expect((await submitProblem({ slug: "two-sum", language: "javascript", code: answer })).ok).toBe(false);
    rl.rateLimit.mockReturnValueOnce({ allowed: false, remaining: 0, retryAfterSeconds: 9 });
    const r = await submitProblem({ slug: "two-sum", language: "javascript", code: answer });
    expect(!r.ok && r.error.message).toContain("9s");
    expect(db.problemSubmission.create).not.toHaveBeenCalled();
  });
  it("a refusal never repeats the code (N7)", async () => {
    const r = await submitProblem({ slug: "two-sum", language: "javascript", code: "secret".repeat(3000) });
    expect(!r.ok && JSON.stringify(r.error)).not.toContain("secret");
  });
  it("a bookmark leaves the notes alone, and the other way round", async () => {
    await setProblemProgress({ slug: "two-sum", bookmarked: true });
    expect(db.problemProgress.upsert.mock.calls[0][0]).toEqual({
      where: { clerkUserId_slug: { clerkUserId: "user_1", slug: "two-sum" } },
      create: { clerkUserId: "user_1", slug: "two-sum", bookmarked: true },
      update: { bookmarked: true },
    });
    await setProblemProgress({ slug: "two-sum", notes: "map first" });
    expect(db.problemProgress.upsert.mock.calls[1][0].update).toEqual({ notes: "map first" });
  });
  it("the solution comes only when asked for, in every written language", async () => {
    const r = await openProblemSolution("two-sum");
    expect(r.ok && Object.keys(r.value.code)).toEqual(["javascript", "python", "java", "cpp"]);
  });
});
