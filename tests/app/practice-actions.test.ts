import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  practiceAttempt: { create: vi.fn(), updateMany: vi.fn(), findFirst: vi.fn() },
  questionPractice: { upsert: vi.fn() },
  jdRequirement: { findFirst: vi.fn() },
}));
const auth = vi.hoisted(() => ({ requireUser: vi.fn(), checkGradeAllowance: vi.fn(), checkTokenAllowance: vi.fn() }));
const features = vi.hoisted(() => ({ requireFeature: vi.fn() }));
const rl = vi.hoisted(() => ({ rateLimit: vi.fn() }));
const grade = vi.hoisted(() => ({ gradeAnswer: vi.fn() }));
const analysisQ = vi.hoisted(() => ({ getQuestion: vi.fn(), getAnalysis: vi.fn() }));
const profileQ = vi.hoisted(() => ({ getProfile: vi.fn(), getBullets: vi.fn(), toDomainBullets: vi.fn() }));

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/services/auth", () => auth);
vi.mock("@/lib/services/features", () => features);
vi.mock("@/lib/services/rate-limit", () => ({
  rateLimit: rl.rateLimit,
  LIMITS: { grade: { limit: 30, windowSeconds: 3600 } },
}));
vi.mock("@/lib/ai/services/grade", () => grade);
vi.mock("@/lib/db/queries/analysis", () => analysisQ);
vi.mock("@/lib/db/queries/profile", () => profileQ);

import { gradeAttempt, saveAttempt, setQuestionPractice } from "@/app/actions/practice";

const QID = "11111111-1111-4111-8111-111111111111";
const AID = "22222222-2222-4222-8222-222222222222";
const ANID = "33333333-3333-4333-8333-333333333333";
const ANSWER = "I would shard the orders table by tenant id and add a lookup service for cross-shard queries.";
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
  vi.resetAllMocks();
  auth.requireUser.mockResolvedValue({ ok: true, value: "user_1" });
  auth.checkGradeAllowance.mockResolvedValue({ ok: true, value: { used: 0, cap: 30 } });
  auth.checkTokenAllowance.mockResolvedValue({ ok: true, value: null });
  features.requireFeature.mockResolvedValue({ ok: true, value: true });
  rl.rateLimit.mockReturnValue({ allowed: true, remaining: 29, retryAfterSeconds: 0 });
  analysisQ.getQuestion.mockResolvedValue({
    id: QID, analysisId: ANID, type: "technical", text: "Shard it?", whyTheyAsk: "Scale.", frame: ["a", "b", "c"],
    checkpoints: ["x", "y", "z"], redFlag: null, evidenceBulletIds: [], sourceRequirementId: null,
  });
  analysisQ.getAnalysis.mockResolvedValue({ id: ANID, title: "Backend", company: "Acme", seniority: null });
  profileQ.getProfile.mockResolvedValue({ id: "p1" });
  profileQ.getBullets.mockResolvedValue([]);
  profileQ.toDomainBullets.mockReturnValue([]);
  db.practiceAttempt.findFirst.mockResolvedValue(null);
  db.practiceAttempt.create.mockResolvedValue({ id: "new1" });
  db.jdRequirement.findFirst.mockResolvedValue(null);
});

describe("practice actions", () => {
  it("saveAttempt writes the member's own columns only — never an answer, grade or run", async () => {
    await saveAttempt({ questionId: QID, rating: "shaky", checkpointsTicked: [true, false, true], secondsUsed: 140 });
    expect(db.practiceAttempt.create.mock.calls[0][0].data).toEqual({ clerkUserId: "user_1", analysisId: ANID, questionId: QID, rating: "shaky", checkpointsTicked: [true, false, true], secondsUsed: 140 });
  });
  it("saveAttempt with an attempt id updates that attempt, scoped to the member", async () => {
    db.practiceAttempt.updateMany.mockResolvedValue({ count: 1 });
    await saveAttempt({ questionId: QID, attemptId: AID, rating: "nailed" });
    expect(db.practiceAttempt.updateMany.mock.calls[0][0].where).toEqual({ id: AID, clerkUserId: "user_1", questionId: QID });
  });
  it("ticks without a rating are refused before any write", async () => {
    const r = await saveAttempt({ questionId: QID, attemptId: AID, checkpointsTicked: [true, true, true] });
    expect(!r.ok && r.error.code).toBe("invalid_input"); expect(db.practiceAttempt.updateMany).not.toHaveBeenCalled();
  });
  it("a 49-character answer is refused before the switch, the caps or the model", async () => {
    const r = await gradeAttempt({ questionId: QID, answerText: "x".repeat(49) });
    expect(!r.ok && r.error.code).toBe("invalid_input"); expect(auth.checkGradeAllowance).not.toHaveBeenCalled(); expect(grade.gradeAnswer).not.toHaveBeenCalled();
  });
  it("an attempt already graded returns its grade and charges nothing", async () => {
    db.practiceAttempt.findFirst.mockResolvedValue({ gradedAt: new Date(), grade: STORED });
    const r = await gradeAttempt({ questionId: QID, attemptId: AID, answerText: ANSWER });
    expect(r).toEqual({ ok: true, value: { attemptId: AID, grade: STORED } });
    expect(features.requireFeature).not.toHaveBeenCalled(); expect(auth.checkGradeAllowance).not.toHaveBeenCalled(); expect(grade.gradeAnswer).not.toHaveBeenCalled();
  });
  it("switch off: refused, no model call", async () => {
    features.requireFeature.mockResolvedValue({ ok: false, error: { code: "feature_off", message: "Grade me (practice) is switched off on Roleform right now." } });
    const r = await gradeAttempt({ questionId: QID, answerText: ANSWER }); expect(!r.ok && r.error.code).toBe("feature_off"); expect(grade.gradeAnswer).not.toHaveBeenCalled();
  });
  it("burst limit refuses with the retry time, no model call", async () => {
    rl.rateLimit.mockReturnValue({ allowed: false, remaining: 0, retryAfterSeconds: 42 });
    const r = await gradeAttempt({ questionId: QID, answerText: ANSWER });
    expect(!r.ok && r.error.code).toBe("invalid_input"); expect(!r.ok && r.error.message).toContain("42s");
    expect(auth.checkGradeAllowance).not.toHaveBeenCalled(); expect(grade.gradeAnswer).not.toHaveBeenCalled();
  });
  it("cap wall passes through, no model call", async () => {
    auth.checkGradeAllowance.mockResolvedValue({ ok: false, error: { code: "cap_wall", message: "m", capWall: { key: "grades" } } });
    const r = await gradeAttempt({ questionId: QID, answerText: ANSWER }); expect(!r.ok && r.error.capWall).toEqual({ key: "grades" }); expect(grade.gradeAnswer).not.toHaveBeenCalled();
  });
  it("checks the switch, limit, cap, then ceiling, with the 'grade' spend kind", async () => {
    grade.gradeAnswer.mockResolvedValue({ ok: true, value: { grade: STORED, aiRunId: "run1" } }); db.practiceAttempt.create.mockResolvedValue({ id: "new1" });
    await gradeAttempt({ questionId: QID, answerText: ANSWER });
    expect(auth.checkTokenAllowance).toHaveBeenCalledWith("user_1", "grade");
    const order = (m: { mock: { invocationCallOrder: number[] } }) => m.mock.invocationCallOrder[0];
    expect(order(features.requireFeature)).toBeLessThan(order(rl.rateLimit));
    expect(order(rl.rateLimit)).toBeLessThan(order(auth.checkGradeAllowance));
    expect(order(auth.checkGradeAllowance)).toBeLessThan(order(auth.checkTokenAllowance));
  });
  it("a new grade is one row with the trimmed answer, the grade and the run", async () => {
    grade.gradeAnswer.mockResolvedValue({ ok: true, value: { grade: STORED, aiRunId: "run1" } }); db.practiceAttempt.create.mockResolvedValue({ id: "new1" });
    const r = await gradeAttempt({ questionId: QID, answerText: `  ${ANSWER}  ` });
    expect(db.practiceAttempt.create.mock.calls[0][0].data).toMatchObject({ clerkUserId: "user_1", analysisId: ANID, questionId: QID, answerText: ANSWER, grade: STORED, aiRunId: "run1", gradedAt: expect.any(Date) });
    expect(db.practiceAttempt.create.mock.calls[0][0].data.rating).toBeUndefined();
    expect(r).toEqual({ ok: true, value: { attemptId: "new1", grade: STORED } });
  });
  it("grading an existing attempt only fills an ungraded one", async () => {
    db.practiceAttempt.findFirst.mockResolvedValue({ gradedAt: null, grade: null }); db.practiceAttempt.updateMany.mockResolvedValue({ count: 1 });
    grade.gradeAnswer.mockResolvedValue({ ok: true, value: { grade: STORED, aiRunId: "run1" } });
    await gradeAttempt({ questionId: QID, attemptId: AID, answerText: ANSWER });
    expect(db.practiceAttempt.updateMany.mock.calls[0][0].where).toEqual({ id: AID, clerkUserId: "user_1", gradedAt: null });
  });
  it("losing the race re-reads and returns the stored grade", async () => {
    db.practiceAttempt.findFirst
      .mockResolvedValueOnce({ gradedAt: null, grade: null })
      .mockResolvedValueOnce({ gradedAt: new Date(), grade: STORED });
    db.practiceAttempt.updateMany.mockResolvedValue({ count: 0 });
    grade.gradeAnswer.mockResolvedValue({ ok: true, value: { grade: { ...STORED, tip: "A different tip entirely." }, aiRunId: "run1" } });
    const r = await gradeAttempt({ questionId: QID, attemptId: AID, answerText: ANSWER });
    expect(r).toEqual({ ok: true, value: { attemptId: AID, grade: STORED } });
  });
  it("a failed grade writes nothing and its message never carries the answer (N7)", async () => {
    grade.gradeAnswer.mockResolvedValue({ ok: false, error: { code: "schema_invalid", message: "That grade came back malformed." } });
    const r = await gradeAttempt({ questionId: QID, answerText: ANSWER });
    expect(db.practiceAttempt.create).not.toHaveBeenCalled(); expect(db.practiceAttempt.updateMany).not.toHaveBeenCalled();
    expect(!r.ok && JSON.stringify(r.error)).not.toContain(ANSWER.slice(0, 30));
  });
  it("refusals before the model never carry the answer either (N7)", async () => {
    const short = "too short but private";
    const r = await gradeAttempt({ questionId: QID, answerText: short });
    expect(!r.ok && JSON.stringify(r.error)).not.toContain("private");
    analysisQ.getQuestion.mockResolvedValue(null);
    const r2 = await gradeAttempt({ questionId: QID, answerText: ANSWER });
    expect(!r2.ok && JSON.stringify(r2.error)).not.toContain(ANSWER.slice(0, 30));
  });
  it("someone else's attempt is not found and costs nothing", async () => {
    db.practiceAttempt.findFirst.mockResolvedValue(null);
    const r = await gradeAttempt({ questionId: QID, attemptId: AID, answerText: ANSWER }); expect(!r.ok && r.error.code).toBe("not_found"); expect(grade.gradeAnswer).not.toHaveBeenCalled();
  });
  it("setQuestionPractice upserts the star, keyed on the question", async () => {
    await setQuestionPractice({ questionId: QID, starred: true });
    const c = db.questionPractice.upsert.mock.calls[0][0];
    expect(c.where).toEqual({ questionId: QID }); expect(c.create).toEqual({ clerkUserId: "user_1", analysisId: ANID, questionId: QID, starred: true, notes: "" }); expect(c.update).toEqual({ starred: true });
  });
});
