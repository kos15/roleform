import { describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn().mockResolvedValue(null) },
  interviewQuestion: { findMany: vi.fn().mockResolvedValue([]) },
  learningPlan: { create: vi.fn().mockResolvedValue({ id: "plan1" }) },
  skillGap: { create: vi.fn().mockResolvedValue({ id: "gap1" }) },
  learningStep: { create: vi.fn().mockResolvedValue({}) },
}));
const bundles = vi.hoisted(() => ({ lookupBundles: vi.fn(), recordCorpusGap: vi.fn(), recordUnresolved: vi.fn(), key: (s: string, l: string) => `${s}:${l}` }));
const live = vi.hoisted(() => ({ assertResourcesLive: vi.fn() }));
const ai = vi.hoisted(() => ({ synthesisePlan: vi.fn() }));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/services/learning/bundles", () => bundles);
vi.mock("@/lib/services/learning/validate", () => live);
vi.mock("@/lib/ai/services/synthesise-plan", () => ai);

import { buildLearningPlan } from "@/lib/services/learning/build-plan";

const course = (id: string) => ({
  id, title: id, provider: "p", author: null, url: "u", mark: "m", type: "video", level: "beginner", isFree: true,
  priceLabel: "Free", lengthLabel: "1h", durationMin: 60, ageMonths: 1, summary: null, entryLabel: null, entryUrl: null,
  tags: [], qualityScore: id === "first" ? 1 : 0.5, docKind: null, isOverview: false,
});

describe("buildLearningPlan", () => {
  it("does not give a replacement course the note written about the dead one", async () => {
    bundles.lookupBundles.mockImplementation(async (reqs: { skillId: string; level: string }[]) =>
      new Map(reqs.map((r) => [bundles.key(r.skillId, r.level), [course("first"), course("second")]])),
    );
    // "first" was live when the note was written and dead by the time of S7.
    live.assertResourcesLive.mockResolvedValue(new Set(["second"]));
    ai.synthesisePlan.mockResolvedValue({
      ok: true,
      value: {
        aiRunId: "run1",
        plan: { opening: "o", sequenceNote: "s", gaps: [{ skillName: "Kubernetes", whyItMatters: "w", unlocksBulletDraft: "", materialNote: "About the first course." }] },
      },
    });

    await buildLearningPlan({
      clerkUserId: "u",
      analysisId: "a",
      jobTitle: "Backend Engineer",
      requirements: [{ id: "r1", kind: "hard_skill", text: "Kubernetes", necessity: "required", mentionCount: 1, skillName: "Kubernetes", evidenceQuote: "Kubernetes" }],
      coverage: [{ requirementId: "r1", status: "absent", evidenceBulletIds: [], rationale: "none" }],
      bullets: [],
      profileSkillNames: [],
      skillIdByName: new Map([["Kubernetes", "s1"]]),
      budgetMin: null,
    });

    expect(ai.synthesisePlan.mock.calls[0][0].gaps[0].material.title).toBe("first");
    expect(db.learningStep.create.mock.calls[0][0].data).toMatchObject({ courseId: "second", note: "" });
  });
});
