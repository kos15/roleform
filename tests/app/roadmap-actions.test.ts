import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getAnalysis: vi.fn(),
  getLazyStageRows: vi.fn(),
  checkRoadmapAllowance: vi.fn(),
  createRoadmap: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/services/auth", () => ({
  requireUser: vi.fn().mockResolvedValue({ ok: true, value: "user_1" }),
  checkRoadmapAllowance: m.checkRoadmapAllowance,
}));
vi.mock("@/lib/services/features", () => ({ requireFeature: vi.fn().mockResolvedValue({ ok: true, value: null }) }));
vi.mock("@/lib/db/queries/analysis", () => ({ getAnalysis: m.getAnalysis, getLazyStageRows: m.getLazyStageRows }));
vi.mock("@/lib/db/queries/roadmap", () => ({
  roadmapExists: vi.fn().mockResolvedValue(false),
  getRoadmap: vi.fn(),
  createRoadmap: m.createRoadmap,
}));

import { buildRoadmap } from "@/app/actions/roadmap";

const row = (o: object) => ({
  status: "ready",
  runningAt: null,
  prepGeneratedAt: null,
  prepFailedAt: null,
  learningGeneratedAt: null,
  learningFailedAt: null,
  ...o,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.checkRoadmapAllowance.mockResolvedValue({ ok: true, value: null });
  m.createRoadmap.mockResolvedValue("rm1");
  m.getLazyStageRows.mockResolvedValue({ questions: false, learningPlan: false });
});

describe("buildRoadmap", () => {
  it("waits until both lazy stages are settled", async () => {
    m.getAnalysis.mockResolvedValue(row({ learningGeneratedAt: new Date() }));
    const r = await buildRoadmap("a1");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe("invalid_input");
      expect(r.error.message).toMatch(/Interview prep and Learning/);
    }
    expect(m.checkRoadmapAllowance).not.toHaveBeenCalled();
    expect(m.createRoadmap).not.toHaveBeenCalled();
  });
  it("builds once both are settled, a failure counting as settled", async () => {
    m.getAnalysis.mockResolvedValue(row({ prepFailedAt: new Date(), learningGeneratedAt: new Date() }));
    expect(await buildRoadmap("a1")).toEqual({ ok: true, value: { roadmapId: "rm1" } });
  });
  it("rows an old-code run wrote count as settled though no marker was set", async () => {
    m.getAnalysis.mockResolvedValue(row({}));
    m.getLazyStageRows.mockResolvedValue({ questions: true, learningPlan: true });
    expect(await buildRoadmap("a1")).toEqual({ ok: true, value: { roadmapId: "rm1" } });
    expect(m.getLazyStageRows).toHaveBeenCalledWith("user_1", "a1");
  });
  it("refuses while a claim is live, even when rows already look settled (a retry may be mid-write)", async () => {
    m.getAnalysis.mockResolvedValue(row({ runningAt: new Date() }));
    m.getLazyStageRows.mockResolvedValue({ questions: true, learningPlan: true });
    const r = await buildRoadmap("a1");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message).toMatch(/still being generated/i);
    expect(m.checkRoadmapAllowance).not.toHaveBeenCalled();
    expect(m.createRoadmap).not.toHaveBeenCalled();
  });
  it("a stale claim is not live, so settled rows build", async () => {
    m.getAnalysis.mockResolvedValue(row({ runningAt: new Date(Date.now() - 10 * 60_000) }));
    m.getLazyStageRows.mockResolvedValue({ questions: true, learningPlan: true });
    expect(await buildRoadmap("a1")).toEqual({ ok: true, value: { roadmapId: "rm1" } });
  });
});
