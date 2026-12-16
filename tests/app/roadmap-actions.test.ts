import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getAnalysis: vi.fn(),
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
vi.mock("@/lib/db/queries/analysis", () => ({ getAnalysis: m.getAnalysis }));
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
});
