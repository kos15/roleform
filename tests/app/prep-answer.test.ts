import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  questionAnswer: { findFirst: vi.fn(), delete: vi.fn(), upsert: vi.fn() },
  jdRequirement: { findFirst: vi.fn() },
  experienceBullet: { findMany: vi.fn() },
}));
const auth = vi.hoisted(() => ({ requireUser: vi.fn(), checkAnswerAllowance: vi.fn(), checkTokenAllowance: vi.fn() }));
const rl = vi.hoisted(() => ({ rateLimit: vi.fn() }));
const answer = vi.hoisted(() => ({ generateAnswer: vi.fn() }));
const analysisQ = vi.hoisted(() => ({ getQuestion: vi.fn(), getAnalysis: vi.fn(), getCatalog: vi.fn(), parseAnswerRow: vi.fn() }));
const profileQ = vi.hoisted(() => ({ getProfile: vi.fn(), getBullets: vi.fn(), toDomainBullets: vi.fn() }));

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/services/auth", () => auth);
vi.mock("@/lib/services/rate-limit", () => ({ rateLimit: rl.rateLimit, LIMITS: { answer: { limit: 30, windowSeconds: 3600 } } }));
vi.mock("@/lib/ai/services/answer", () => answer);
vi.mock("@/lib/db/queries/analysis", () => analysisQ);
vi.mock("@/lib/db/queries/profile", () => profileQ);

import { draftAnswer } from "@/app/actions/prep";

const worked = { headline: "h", sections: [], resumeHooks: [], keyConcepts: [] };

beforeEach(() => {
  vi.resetAllMocks();
  auth.requireUser.mockResolvedValue({ ok: true, value: "user_1" });
  auth.checkAnswerAllowance.mockResolvedValue({ ok: true, value: null });
  auth.checkTokenAllowance.mockResolvedValue({ ok: true, value: null });
  rl.rateLimit.mockReturnValue({ allowed: true, retryAfterSeconds: 0 });
  db.questionAnswer.findFirst.mockResolvedValue(null);
  db.questionAnswer.upsert.mockResolvedValue({});
  analysisQ.getAnalysis.mockResolvedValue({ id: "an1", title: "Backend", company: "Acme", seniority: null });
  analysisQ.getCatalog.mockResolvedValue([]);
  analysisQ.parseAnswerRow.mockReturnValue({ ...worked, followUps: [] });
  profileQ.getProfile.mockResolvedValue({ id: "p1" });
  profileQ.getBullets.mockResolvedValue([]);
  profileQ.toDomainBullets.mockReturnValue([]);
  answer.generateAnswer.mockResolvedValue({ ok: true, value: { answer: worked, aiRunId: "run1" } });
});

describe("draftAnswer", () => {
  it.each([[["Why that key?", "What if it doubles?"]], [[]]])("stores the question's own follow-ups: %j", async (followUps) => {
    analysisQ.getQuestion.mockResolvedValue({
      id: "q1", analysisId: "an1", type: "technical", text: "Shard it?", whyTheyAsk: "Scale.", frame: [],
      followUps, evidenceBulletIds: [], sourceRequirementId: null,
    });
    await draftAnswer("q1");
    const args = db.questionAnswer.upsert.mock.calls[0][0];
    expect(args.create.followUps).toEqual(followUps);
    expect(args.update.followUps).toEqual(followUps);
  });
});
