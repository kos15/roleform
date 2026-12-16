import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  interviewQuestion: { findMany: vi.fn() },
  learningPlan: { create: vi.fn() },
  skillGap: { create: vi.fn() },
  learningStep: { create: vi.fn() },
}));
const synthesisePlan = vi.hoisted(() => vi.fn());
const lookupBundles = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/ai/services/synthesise-plan", () => ({ synthesisePlan }));
vi.mock("@/lib/services/learning/bundles", () => ({
  key: (id: string, level: string) => `${id}:${level}`,
  lookupBundles,
  recordCorpusGap: vi.fn(),
  recordUnresolved: vi.fn(),
}));
vi.mock("@/lib/services/learning/validate", () => ({ assertResourcesLive: vi.fn().mockResolvedValue(new Set()) }));

import { buildLearningPlan } from "@/lib/services/learning/build-plan";
import { hasLearningGaps } from "@/lib/domain/severity";

const requirements = [
  {
    id: "r1", kind: "hard_skill" as const, text: "PostgreSQL experience", necessity: "required" as const,
    mentionCount: 1, skillName: "PostgreSQL", evidenceQuote: "PostgreSQL experience",
  },
];
const coverage = [{ requirementId: "r1", status: "evidenced" as const, evidenceBulletIds: ["b1"], rationale: "" }];
const bulletOf = (text: string) => ({
  id: "b1", text, scope: "work" as const, scopeRef: "work.0", skillNames: ["PostgreSQL"], recencyMonths: 6,
});

const argsFor = (text: string) => ({
  clerkUserId: "user_1",
  analysisId: "a1",
  jobTitle: "Backend Engineer",
  requirements,
  coverage,
  bullets: [bulletOf(text)],
  profileSkillNames: ["PostgreSQL"],
  skillIdByName: new Map([["PostgreSQL", "s1"]]),
  budgetMin: null,
});

beforeEach(() => {
  vi.clearAllMocks();
  db.user.findUnique.mockResolvedValue({ capCourses: 3, role: "member" });
  db.interviewQuestion.findMany.mockResolvedValue([]);
  db.learningPlan.create.mockResolvedValue({ id: "p1" });
  db.skillGap.create.mockResolvedValue({ id: "g1" });
  lookupBundles.mockResolvedValue(new Map());
  synthesisePlan.mockResolvedValue({ ok: false, error: { code: "x", message: "x" } });
});

describe("buildLearningPlan model call", () => {
  it.each([
    ["Designed PostgreSQL schemas for the billing service", true],
    ["Cut PostgreSQL query time by 40% on the billing service", false],
  ])("%s -> predicate %s, model call exactly when true", async (text, gaps) => {
    const args = argsFor(text);
    expect(hasLearningGaps(args)).toBe(gaps);
    await buildLearningPlan(args);
    expect(synthesisePlan).toHaveBeenCalledTimes(gaps ? 1 : 0);
  });
});
