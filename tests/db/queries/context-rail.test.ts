import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  interviewRound: { findFirst: vi.fn() },
  learningStep: { findMany: vi.fn() },
  interviewQuestion: { findMany: vi.fn() },
  questionAnswer: { findMany: vi.fn() },
  quizRound: { findMany: vi.fn() },
  resumeDraft: { findMany: vi.fn() },
  analysis: { findFirst: vi.fn() },
  learningPlan: { findFirst: vi.fn() },
  experienceBullet: { findMany: vi.fn() },
}));
const getRoadmap = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/db/queries/roadmap", () => ({ getRoadmap }));

import { getRailData } from "@/lib/db/queries/context-rail";

const ON = { roadmap: true, rounds: true, rapid: true };

beforeEach(() => {
  vi.clearAllMocks();
  getRoadmap.mockResolvedValue({
    items: [
      { key: "learn-step-s1", label: "Learn K8s", href: "/l", doneAt: new Date() },
      { key: "learn-gap-g9", label: "Gap", href: "/l", doneAt: new Date() },
      { key: "rehearse-q1", label: "Rehearse", href: "/p", doneAt: null },
    ],
  });
  db.interviewRound.findFirst.mockResolvedValue(null);
  db.learningStep.findMany.mockResolvedValue([
    { id: "s1", ordinal: 0, isPrimary: true, course: { title: "K8s 101", provider: "P", lengthLabel: "2h" }, gap: { skill: { name: "Kubernetes" } }, unlocksBullet: null },
    { id: "s2", ordinal: 1, isPrimary: true, course: { title: "Terraform", provider: "Q", lengthLabel: "1h" }, gap: { skill: { name: "Terraform" } }, unlocksBullet: { text: "Ran infra" } },
  ]);
  db.interviewQuestion.findMany.mockResolvedValue([
    { id: "q1", text: "Tell me", type: "behavioral", likely: true, evidenceBulletIds: ["b1"] },
  ]);
  db.questionAnswer.findMany.mockResolvedValue([]);
  db.quizRound.findMany.mockResolvedValue([
    { questions: [{ topic: "SQL", difficulty: "easy", stem: "s", options: ["a", "b", "c", "d"], answerIndex: 0, explanation: "e" }], picks: [2] },
  ]);
  db.resumeDraft.findMany.mockResolvedValue([
    { atsRating: "High", tailoredBullets: [{ sourceBulletId: "b1" }, { sourceBulletId: "b2" }] },
    { atsRating: "Low", tailoredBullets: [{ sourceBulletId: "b1" }] },
  ]);
  db.analysis.findFirst.mockResolvedValue({ profileId: "p1", prepGeneratedAt: new Date(), prepFailedAt: null, learningGeneratedAt: null, learningFailedAt: null });
  db.learningPlan.findFirst.mockResolvedValue(null);
  db.experienceBullet.findMany.mockImplementation(async ({ where }: { where: { retiredAt?: null } }) =>
    "retiredAt" in where
      ? ["b1", "b2", "b3", "b4", "b5", "b6"].map((id) => ({ id }))
      : [{ id: "b1", text: "Shipped X" }],
  );
});

describe("getRailData", () => {
  it("scopes every read by the session subject", async () => {
    await getRailData("user_1", "a1", ON);
    for (const fn of [db.learningStep.findMany, db.interviewQuestion.findMany, db.questionAnswer.findMany, db.resumeDraft.findMany, db.quizRound.findMany, db.experienceBullet.findMany]) {
      expect(fn.mock.calls[0][0].where.clerkUserId).toBe("user_1");
    }
  });

  it("projects each block from rows", async () => {
    const r = await getRailData("user_1", "a1", ON);
    expect(r.roadmap).toEqual({ done: 2, total: 3, next: { label: "Rehearse", href: "/p" } });
    // s1 is ticked on the roadmap, so the rail moves to s2.
    expect(r.learning).toEqual({ course: "Terraform", provider: "Q", length: "1h", skill: "Terraform", unlocks: "Ran infra" });
    expect(r.prep).toEqual({ answered: 0, total: 1, next: { id: "q1", text: "Tell me", gap: false, evidence: [{ id: "b1", text: "Shipped X" }] } });
    expect(r.planned).toBe(true);
    expect(r.rapid).toEqual({ rounds: 1, weak: [{ topic: "SQL", missed: 1, asked: 1 }] });
    expect(r.resumes).toEqual({ ratings: { High: 1, Medium: 0, Low: 1 }, used: 2, total: 6 });
  });

  it("reports which lazy stages have been drawn", async () => {
    const r = await getRailData("user_1", "a1", ON);
    expect(r.drawn).toEqual({ prep: true, learning: false });
    expect(r.failed).toEqual({ prep: false, learning: false });
    expect(db.analysis.findFirst.mock.calls[0][0].select).toEqual({
      profileId: true, prepGeneratedAt: true, prepFailedAt: true, learningGeneratedAt: true, learningFailedAt: true,
    });
  });

  it("carries a failed stage, so the rail does not say 'not drawn yet'", async () => {
    db.analysis.findFirst.mockResolvedValue({ profileId: "p1", prepGeneratedAt: new Date(), prepFailedAt: null, learningGeneratedAt: null, learningFailedAt: new Date() });
    const r = await getRailData("user_1", "a1", ON);
    expect(r.drawn).toEqual({ prep: true, learning: false });
    expect(r.failed).toEqual({ prep: false, learning: true });
  });

  it("rows an old-code run wrote count as drawn though no marker was set", async () => {
    db.analysis.findFirst.mockResolvedValue({ profileId: "p1", prepGeneratedAt: null, prepFailedAt: null, learningGeneratedAt: null, learningFailedAt: new Date() });
    db.learningPlan.findFirst.mockResolvedValue({ id: "lp1" });
    const r = await getRailData("user_1", "a1", ON);
    expect(r.drawn).toEqual({ prep: true, learning: true });
    expect(r.failed).toEqual({ prep: false, learning: false });
  });

  it("leaves switched-off surfaces out", async () => {
    const r = await getRailData("user_1", "a1", { roadmap: false, rounds: false, rapid: false });
    expect(r.roadmap).toBeNull();
    expect(r.round).toBeNull();
    expect(r.rapid).toBeNull();
    expect(db.interviewRound.findFirst).not.toHaveBeenCalled();
    expect(db.quizRound.findMany).not.toHaveBeenCalled();
  });
});
