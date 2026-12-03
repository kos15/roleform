/**
 * A plan's hidden ceiling must never exceed the column's CHECK bound (N21/N22):
 * the admin save refuses it, and the live catalog clamps a stored row.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PLANS } from "@/lib/content/pricing";
import { QUOTA_BY_KEY } from "@/lib/domain/quotas";

const db = vi.hoisted(() => ({
  planConfig: { findMany: vi.fn(), upsert: vi.fn(), updateMany: vi.fn(), findUnique: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("react", async (orig) => ({ ...(await orig<typeof import("react")>()), cache: <T,>(f: T) => f }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/app/actions/admin", () => ({ requireAdmin: vi.fn(async () => ({ ok: true, value: "admin_1" })) }));

import { loadPlans } from "@/lib/services/plans/catalog";
import { savePlanConfig } from "@/app/actions/admin-controls";

const ultra = PLANS[2];
const input = (caps = {}) => ({
  id: "ultra" as const, name: "Ultra", pricePaise: 129_900, unit: "per month", tagline: "t", cta: "Go", featured: false,
  caps: { ...ultra.caps, ...caps },
});

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation(async (fn: (tx: typeof db) => Promise<unknown>) => fn(db));
});

describe("plan ceilings", () => {
  it("savePlanConfig refuses counts whose ceiling overflows, naming counts not tokens", async () => {
    const r = await savePlanConfig(input({ analyses: 200 }));
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error.message).not.toMatch(/token/i);
    expect(!r.ok && r.error.message).toMatch(/counts/i);
    expect(db.planConfig.upsert).not.toHaveBeenCalled();
  });
  it("savePlanConfig still saves the shipped Ultra", async () => {
    expect((await savePlanConfig(input())).ok).toBe(true);
  });
  it("loadPlans never returns tokens above the column bound", async () => {
    db.planConfig.findMany.mockResolvedValue([{
      id: "ultra", name: "Ultra", pricePaise: 129_900, unit: "per month", tagline: "t", cta: "Go", featured: false,
      capTokens: 1, capAnalyses: 200, capResumes: 11, capAnswers: 200, capCourses: 3, capRoadmaps: 200, capJobSearches: 200, capPractice: 200, capGrades: 200,
    }]);
    const plans = await loadPlans();
    expect(plans.find((p) => p.id === "ultra")!.caps.tokens).toBeLessThanOrEqual(QUOTA_BY_KEY.tokens.max);
  });
});
