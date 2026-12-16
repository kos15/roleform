import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  analysis: { findFirst: vi.fn(), updateMany: vi.fn() },
  interviewQuestion: { count: vi.fn(), createMany: vi.fn() },
  learningPlan: { findFirst: vi.fn() },
  jdRequirement: { findMany: vi.fn() },
}));
const getRequirements = vi.hoisted(() => vi.fn());
const getCoverage = vi.hoisted(() => vi.fn());
const getProfileById = vi.hoisted(() => vi.fn());
const getBullets = vi.hoisted(() => vi.fn());
const toDomainBullets = vi.hoisted(() => vi.fn());
const generateQuestions = vi.hoisted(() => vi.fn());
const buildLearningPlan = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/db/queries/analysis", () => ({ getRequirements, getCoverage, getProfileById }));
vi.mock("@/lib/db/queries/profile", () => ({ getBullets, toDomainBullets }));
vi.mock("@/lib/ai/services/interview", () => ({ generateQuestions }));
vi.mock("@/lib/services/learning/build-plan", () => ({ buildLearningPlan }));

import { learningHasGaps, runLazyStage } from "@/lib/services/pipeline/lazy-stages";
import { RUN_LOCK_STALE_MS } from "@/lib/services/pipeline/background";

const NOW = new Date("2026-12-15T10:00:00.000Z");

const ROW = {
  id: "a1", clerkUserId: "user_1", profileId: "p1", title: "Backend Engineer", company: "Acme", seniority: "senior",
  status: "ready", runningAt: null, prepGeneratedAt: null, prepFailedAt: null, learningGeneratedAt: null, learningFailedAt: null,
};
const REQ = {
  id: "r1", kind: "hard_skill", text: "Operate Postgres at scale", necessity: "required", mentionCount: 2,
  skillName: "PostgreSQL", evidenceQuote: "Operate Postgres at scale",
};
const BULLET = {
  id: "b1", text: "Cut p99 query latency from 900 ms to 120 ms on Postgres", scope: "work", scopeRef: "work.0",
  skillNames: ["PostgreSQL"], recencyMonths: 6,
};
const COV = { requirementId: "r1", status: "evidenced", evidenceBulletIds: ["b1"], rationale: "x" };
const Q = (type: string, ids: string[]) => ({
  type, text: "After a deploy p99 went from 80 ms to 900 ms. Diagnose in order.", likely: false,
  whyTheyAsk: "The posting names Postgres.", frame: ["a", "b", "c"].map((x) => `Lead with ${x}`),
  checkpoints: ["Names the failure first", "Orders the checks", "States the trade-off"],
  followUps: ["What if the pool is fine?"], redFlag: "Guessing without a measurement.",
  evidenceBulletIds: ids, sourceRequirementText: "Operate Postgres at scale",
});

const datas = () => db.analysis.updateMany.mock.calls.map((c) => c[0].data);
const args = (over: Record<string, unknown> = {}) => ({ clerkUserId: "user_1", analysisId: "a1", stage: "prep" as const, ...over });

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  let claimed = false;
  db.analysis.updateMany.mockImplementation(async (a: { data: { runningAt?: unknown } }) => {
    if (a.data.runningAt instanceof Date) {
      if (claimed) return { count: 0 };
      claimed = true;
    }
    return { count: 1 };
  });
  db.analysis.findFirst.mockResolvedValue({ ...ROW });
  getProfileById.mockResolvedValue({ id: "p1", resumeJson: { skills: [{ name: "PostgreSQL", keywords: ["SQL"] }] } });
  getBullets.mockResolvedValue([]);
  toDomainBullets.mockReturnValue([BULLET]);
  getRequirements.mockResolvedValue([REQ]);
  getCoverage.mockResolvedValue([COV]);
  db.jdRequirement.findMany.mockResolvedValue([{ skill: { id: "s1", name: "PostgreSQL" } }]);
  db.interviewQuestion.count.mockResolvedValue(0);
  db.interviewQuestion.createMany.mockResolvedValue({ count: 2 });
  db.learningPlan.findFirst.mockResolvedValue(null);
  generateQuestions.mockResolvedValue({ ok: true, value: { questions: [Q("technical", ["b1"]), Q("gap", [])], aiRunId: "run1" } });
  buildLearningPlan.mockResolvedValue({ gapCount: 1, fallbackCount: 0, stepCount: 1, narrativeDegraded: false, protectedNotice: null });
});
afterEach(() => vi.useRealTimers());

async function finish(start: Awaited<ReturnType<typeof runLazyStage>>) {
  if (start.outcome !== "started") throw new Error("expected started");
  return start.done;
}

describe("runLazyStage", () => {
  it("two concurrent opens: one claim wins, one follows, one model call", async () => {
    const [x, y] = await Promise.all([runLazyStage(args()), runLazyStage(args())]);
    expect([x.outcome, y.outcome].sort()).toEqual(["following", "started"]);
    expect(await finish(x.outcome === "started" ? x : y)).toBe("generated");
    expect(generateQuestions).toHaveBeenCalledTimes(1);
    expect(db.analysis.updateMany.mock.calls[0][0]).toEqual({
      where: {
        id: "a1", clerkUserId: "user_1", status: "ready", prepGeneratedAt: null, prepFailedAt: null,
        OR: [{ runningAt: null }, { runningAt: { lt: new Date(NOW.getTime() - RUN_LOCK_STALE_MS) } }],
      },
      data: { runningAt: NOW },
    });
  });

  it("retry clears the failure in the claim", async () => {
    await finish(await runLazyStage(args({ retry: true })));
    const claim = db.analysis.updateMany.mock.calls[0][0];
    expect("prepFailedAt" in claim.where).toBe(false);
    expect(claim.data).toEqual({ runningAt: NOW, prepFailedAt: null });
  });

  it("prep is idempotent on rows", async () => {
    db.interviewQuestion.count.mockResolvedValue(3);
    await finish(await runLazyStage(args()));
    expect(generateQuestions).not.toHaveBeenCalled();
    expect(datas()).toEqual([{ runningAt: NOW }, { prepGeneratedAt: NOW, prepFailedAt: null }, { runningAt: null }]);
  });

  it("prep writes the questions and marks generated", async () => {
    expect(await finish(await runLazyStage(args()))).toBe("generated");
    expect(db.interviewQuestion.createMany.mock.calls[0][0].data).toHaveLength(2);
    expect(generateQuestions).toHaveBeenCalledWith(
      expect.objectContaining({
        clerkUserId: "user_1", analysisId: "a1", jobTitle: "Backend Engineer", company: "Acme",
        seniority: "senior", requirements: [REQ], bullets: [BULLET], absentRequirements: [],
      }),
    );
  });

  it("a model failure marks prep failed, logs no content, and releases", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    generateQuestions.mockResolvedValue({ ok: false, error: { code: "model_error", message: "x" } });
    expect(await finish(await runLazyStage(args()))).toBe("failed");
    expect(datas()).toEqual([{ runningAt: NOW }, { prepFailedAt: NOW }, { runningAt: null }]);
    const line = String(spy.mock.calls[0][0]);
    expect(line).toMatch(/^\[lazy-stage\] stage=prep error=Error/);
    expect(line).not.toContain("Postgres");
    spy.mockRestore();
  });

  it("no usable question is a failure, not an empty tab", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    generateQuestions.mockResolvedValue({ ok: true, value: { questions: [], aiRunId: "run1" } });
    expect(await finish(await runLazyStage(args()))).toBe("failed");
    expect(datas()).toContainEqual({ prepFailedAt: NOW });
    expect(db.interviewQuestion.createMany).not.toHaveBeenCalled();
  });

  it("learning draws prep first inside the same claim", async () => {
    const order: string[] = [];
    generateQuestions.mockImplementation(async () => {
      order.push("prep");
      return { ok: true, value: { questions: [Q("technical", ["b1"])], aiRunId: "run1" } };
    });
    buildLearningPlan.mockImplementation(async () => {
      order.push("learning");
      return { gapCount: 1, fallbackCount: 0, stepCount: 1, narrativeDegraded: false, protectedNotice: null };
    });
    expect(await finish(await runLazyStage(args({ stage: "learning" })))).toBe("generated");
    expect(order).toEqual(["prep", "learning"]);
    expect(datas()).toEqual([
      { runningAt: NOW },
      { prepGeneratedAt: NOW, prepFailedAt: null },
      { learningGeneratedAt: NOW, learningFailedAt: null },
      { runningAt: null },
    ]);
    expect(buildLearningPlan).toHaveBeenCalledTimes(1);
    expect(buildLearningPlan).toHaveBeenCalledWith(
      expect.objectContaining({
        budgetMin: null, jobTitle: "Backend Engineer", profileSkillNames: ["PostgreSQL"],
        skillIdByName: new Map([["PostgreSQL", "s1"]]),
      }),
    );
  });

  it("learning after a failed prep goes on unbound", async () => {
    db.analysis.findFirst.mockResolvedValue({ ...ROW, prepFailedAt: NOW });
    expect(await finish(await runLazyStage(args({ stage: "learning" })))).toBe("generated");
    expect(generateQuestions).not.toHaveBeenCalled();
    expect(buildLearningPlan).toHaveBeenCalledTimes(1);
  });

  it("learning is idempotent on the plan row", async () => {
    db.analysis.findFirst.mockResolvedValue({ ...ROW, prepGeneratedAt: NOW });
    db.learningPlan.findFirst.mockResolvedValue({ id: "lp1" });
    await finish(await runLazyStage(args({ stage: "learning" })));
    expect(buildLearningPlan).not.toHaveBeenCalled();
    expect(datas()).toContainEqual({ learningGeneratedAt: NOW, learningFailedAt: null });
  });

  it("zero gaps settles generated with no plan row", async () => {
    db.analysis.findFirst.mockResolvedValue({ ...ROW, prepGeneratedAt: NOW });
    buildLearningPlan.mockResolvedValue({ gapCount: 0, fallbackCount: 0, stepCount: 0, narrativeDegraded: false, protectedNotice: null });
    await finish(await runLazyStage(args({ stage: "learning" })));
    expect(datas()).toContainEqual({ learningGeneratedAt: NOW, learningFailedAt: null });
  });

  it("a learning failure marks failed and done never rejects", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.analysis.findFirst.mockResolvedValue({ ...ROW, prepGeneratedAt: NOW });
    buildLearningPlan.mockRejectedValue(new Error("boom"));
    expect(await finish(await runLazyStage(args({ stage: "learning" })))).toBe("failed");
    expect(datas()).toContainEqual({ learningFailedAt: NOW });
    expect(datas().at(-1)).toEqual({ runningAt: null });
  });

  it("the release matches only the claim this run wrote", async () => {
    await finish(await runLazyStage(args()));
    const release = db.analysis.updateMany.mock.calls.at(-1)![0];
    expect(release).toEqual({ where: { id: "a1", clerkUserId: "user_1", runningAt: NOW }, data: { runningAt: null } });
  });

  it("a missing profile fails the stage and still releases", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getProfileById.mockResolvedValue(null);
    expect(await finish(await runLazyStage(args()))).toBe("failed");
    expect(datas().at(-1)).toEqual({ runningAt: null });
  });
});

describe("learningHasGaps", () => {
  it("a quantified evidenced bullet leaves nothing to plan", async () => {
    expect(await learningHasGaps("user_1", "a1")).toBe(false);
    expect(db.jdRequirement.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ clerkUserId: "user_1" }) }));
  });

  it("an evidenced but unquantified bullet still leaves a gap, so Learning is metered", async () => {
    toDomainBullets.mockReturnValue([{ ...BULLET, text: "Designed PostgreSQL schemas for the billing service" }]);
    expect(await learningHasGaps("user_1", "a1")).toBe(true);
  });
});
