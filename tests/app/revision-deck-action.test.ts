import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ revisionDeck: { findFirst: vi.fn(), findMany: vi.fn(), upsert: vi.fn(), delete: vi.fn() } }));
const auth = vi.hoisted(() => ({ requireUser: vi.fn(), checkPracticeAllowance: vi.fn(), checkTokenAllowance: vi.fn() }));
const features = vi.hoisted(() => ({ requireFeature: vi.fn() }));
const rl = vi.hoisted(() => ({ rateLimit: vi.fn() }));
const ai = vi.hoisted(() => ({ generateRevisionDeck: vi.fn(), generateQuizRound: vi.fn(), generateChallenge: vi.fn(), reviewCode: vi.fn() }));
const analysisQ = vi.hoisted(() => ({ getAnalysis: vi.fn(), getRequirements: vi.fn(), getCoverage: vi.fn() }));

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/services/auth", () => auth);
vi.mock("@/lib/services/features", () => features);
vi.mock("@/lib/services/rate-limit", () => ({ rateLimit: rl.rateLimit, LIMITS: { drill: { limit: 30, windowSeconds: 3600 } } }));
vi.mock("@/lib/ai/services/drill", () => ai);
vi.mock("@/lib/db/queries/analysis", () => analysisQ);

import { buildRevisionDeck } from "@/app/actions/drill";

const cards = Array.from({ length: 20 }, (_, i) => ({
  topic: `Topic ${i % 4}`,
  title: `Concept ${i}`,
  recall: "What does this concept do?",
  answer: "It does the thing it names.",
  keyPoints: ["The mechanism", "The trade-off"],
  example: "",
  pitfall: "Mixing it up.",
}));

beforeEach(() => {
  vi.resetAllMocks();
  auth.requireUser.mockResolvedValue({ ok: true, value: "user_1" });
  features.requireFeature.mockResolvedValue({ ok: true, value: true });
  db.revisionDeck.findFirst.mockResolvedValue(null);
  db.revisionDeck.findMany.mockResolvedValue([{ minutes: 45, cards }]);
});

describe("buildRevisionDeck", () => {
  it("serves a shorter deck from a longer one without spending anything", async () => {
    const r = await buildRevisionDeck("an1", 20);
    if (!r.ok) throw new Error("expected ok");
    expect(r.value).toMatchObject({ minutes: 20, slicedFrom: 45 });
    expect(r.value.cards).toHaveLength(10);
    expect(db.revisionDeck.findMany.mock.calls[0][0].where).toEqual({ clerkUserId: "user_1", analysisId: "an1", minutes: { gt: 20 } });
    for (const spend of [auth.checkPracticeAllowance, auth.checkTokenAllowance, rl.rateLimit, ai.generateRevisionDeck, db.revisionDeck.upsert]) {
      expect(spend).not.toHaveBeenCalled();
    }
  });
});
