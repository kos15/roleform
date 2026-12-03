import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  questionPractice: { findMany: vi.fn() },
  practiceAttempt: { findMany: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db }));

import { getPracticeState } from "@/lib/db/queries/practice";

const STORED = {
  checkpoints: [
    { reading: "Names the shard key.", met: true },
    { reading: "No rebalancing plan.", met: false },
    { reading: "Mentions the hot shard.", met: true },
  ],
  hits: [],
  misses: [],
  factCorrections: [],
  unbackedClaims: [],
  followUp: "What happens when one tenant outgrows its shard?",
  tip: "Open with the shard key and why.",
  rubric: ["R1", "R2", "R3"],
  rubricSource: "checkpoints" as const,
};

beforeEach(() => {
  vi.clearAllMocks();
  db.questionPractice.findMany.mockResolvedValue([]);
  db.practiceAttempt.findMany.mockResolvedValue([]);
});

describe("getPracticeState", () => {
  it("reads only the member's rows for this analysis and never the typed answer (N7)", async () => {
    await getPracticeState("user_1", "an1");
    const call = db.practiceAttempt.findMany.mock.calls.find((c) => !c[0].where.gradedAt)![0];
    expect(call.where).toEqual({ clerkUserId: "user_1", analysisId: "an1" });
    expect(Object.keys(call.select).sort()).toEqual(["createdAt", "id", "questionId", "rating"]);
    for (const c of db.practiceAttempt.findMany.mock.calls) expect(c[0].select.answerText).toBeUndefined();
    expect(db.questionPractice.findMany.mock.calls[0][0].where).toEqual({ clerkUserId: "user_1", analysisId: "an1" });
  });

  it("orders attempts by createdAt then id so equal timestamps tie-break stably", async () => {
    await getPracticeState("user_1", "an1");
    const call = db.practiceAttempt.findMany.mock.calls.find((c) => !c[0].where.gradedAt)![0];
    expect(call.orderBy).toEqual([{ createdAt: "asc" }, { id: "asc" }]);
  });

  it("a stored grade that no longer parses is not rendered", async () => {
    db.practiceAttempt.findMany.mockImplementation(async (a: { where: { gradedAt?: unknown } }) =>
      a.where.gradedAt
        ? [
            { id: "a1", questionId: "q1", gradedAt: new Date(), grade: STORED },
            { id: "a2", questionId: "q2", gradedAt: new Date(), grade: { junk: true } },
          ]
        : [],
    );
    expect((await getPracticeState("user_1", "an1")).recentGrades.map((g) => g.attemptId)).toEqual(["a1"]);
  });
});
