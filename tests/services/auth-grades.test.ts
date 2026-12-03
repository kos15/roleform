/**
 * The graded-answer allowance (F34). `@/lib/db` is mocked; each test sets what it reads.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  practiceAttempt: { count: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn(), currentUser: vi.fn() }));
vi.mock("@/lib/db/queries/plan", () => ({ settlePlan: vi.fn(async () => {}) }));
vi.mock("@/lib/admin/members", () => ({ listAdmins: async () => [] }));
vi.mock("@/lib/admin/defaults", () => ({ workspaceDefaults: vi.fn(), capsFromDefaults: vi.fn() }));
vi.mock("@/lib/db/queries/tokens", () => ({ accountTokens: vi.fn() }));
vi.mock("@/lib/services/plans/catalog", () => ({
  loadPlanAbove: async () => ({ id: "ultra", name: "Ultra", price: "₹1,299", caps: { grades: 150 } }),
  loadPlan: vi.fn(),
}));

import { checkGradeAllowance } from "@/lib/services/auth";

const row = (o = {}) => ({ capGrades: 30, suspended: false, quotaResetsAt: new Date("2026-11-20T00:00:00Z"), role: "member", plan: "pro", ...o });

beforeEach(() => vi.clearAllMocks());

describe("checkGradeAllowance", () => {
  it("Off on the plan: a cap wall that says practice stays free", async () => {
    db.user.findUnique.mockResolvedValue(row({ capGrades: 0, plan: "free" })); db.practiceAttempt.count.mockResolvedValue(0);
    const r = await checkGradeAllowance("user_1");
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatchObject({ code: "cap_wall", message: "Grading isn't on your plan. Practice — rating, notes, the timer and your own checkpoint ticks — stays free.", capWall: { key: "grades", cap: 0, upgrade: { id: "ultra", cap: 150 } } });
  });
  it("used up", async () => { db.user.findUnique.mockResolvedValue(row()); db.practiceAttempt.count.mockResolvedValue(30);
    const r = await checkGradeAllowance("user_1"); expect(!r.ok && r.error.message).toBe("You've used all 30 graded answers in this cycle; grades you've had stay readable."); });
  it("inside the cap, counted from graded attempts", async () => { db.user.findUnique.mockResolvedValue(row()); db.practiceAttempt.count.mockResolvedValue(29);
    expect(await checkGradeAllowance("user_1")).toEqual({ ok: true, value: { used: 29, cap: 30 } });
    expect(db.practiceAttempt.count.mock.calls[0][0].where).toEqual({ clerkUserId: "user_1", gradedAt: { gte: expect.any(Date) } }); });
  it("suspended: refused without a wall, nothing counted", async () => { db.user.findUnique.mockResolvedValue(row({ suspended: true }));
    const r = await checkGradeAllowance("user_1"); expect(!r.ok && r.error.code).toBe("quota_exhausted"); expect(!r.ok && r.error.capWall).toBeUndefined(); expect(db.practiceAttempt.count).not.toHaveBeenCalled(); });
  it("admins are uncapped", async () => { db.user.findUnique.mockResolvedValue(row({ role: "admin", capGrades: 0 })); db.practiceAttempt.count.mockResolvedValue(3);
    expect(await checkGradeAllowance("user_1")).toEqual({ ok: true, value: { used: 3, cap: Number.POSITIVE_INFINITY } }); });
});
