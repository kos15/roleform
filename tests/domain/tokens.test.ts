import { describe, expect, it } from "vitest";
import {
  RUN_ESTIMATE,
  SPEND,
  TOKEN_STAGES,
  WORST_CASE,
  LAZY_CALIBRATION_PURPOSES,
  lazyCalibration,
  lazyStageEstimate,
  shortfall,
  tokenBalance,
} from "@/lib/domain/tokens";

describe("lazy-stage metering", () => {
  it("a run is three stages; prep and learning are drawn later", () => {
    expect(TOKEN_STAGES.map((s) => s.stage)).toEqual(["Reading the posting", "Matching against your profile", "Rewriting your résumé"]);
    expect(RUN_ESTIMATE).toBe(16_800);
  });
  it("prep and learning are their own spend kinds", () => {
    expect(SPEND.prep).toEqual({ estimate: 6_000, label: "your interview questions", noun: "Interview prep" });
    expect(SPEND.learning).toEqual({ estimate: 2_400, label: "your learning plan", noun: "A learning plan" });
    expect([WORST_CASE.prep, WORST_CASE.learning]).toEqual([18_000, 7_200]);
  });
  it("learning carries prep's estimate while prep is unsettled", () => {
    expect([lazyStageEstimate("prep", false), lazyStageEstimate("prep", true), lazyStageEstimate("learning", true), lazyStageEstimate("learning", false)]).toEqual([6_000, 6_000, 2_400, 8_400]);
  });
  it("shortfall takes an explicit estimate", () => {
    const b = tokenBalance({ allowance: 10_000, topups: 0, used: 5_000 });
    expect(shortfall(b, "learning", 8_400)).toBe(3_400);
    expect(shortfall(b, "learning")).toBe(0);
  });
});

describe("lazyCalibration", () => {
  it("names the agents whose usage calibrates each lazy estimate", () => {
    expect(LAZY_CALIBRATION_PURPOSES).toEqual({ prep: "interview_questions", learning: "synthesise_learning_plan" });
  });
  it("compares measured p50/p95 per stage against LAZY_ESTIMATES", () => {
    const runs = [
      ...[4_000, 5_000, 9_000, 7_000].map((total) => ({ purpose: "interview_questions", total })),
      { purpose: "synthesise_learning_plan", total: 2_000 },
      { purpose: "analyze_jd", total: 99_999 },
    ];
    expect(lazyCalibration(runs)).toEqual([
      { stage: "prep", purpose: "interview_questions", n: 4, p50: 7_000, p95: 9_000, estimate: 6_000 },
      { stage: "learning", purpose: "synthesise_learning_plan", n: 1, p50: 2_000, p95: 2_000, estimate: 2_400 },
    ]);
  });
  it("a stage with no runs reports n 0, never a made-up number", () => {
    expect(lazyCalibration([])[0]).toEqual({ stage: "prep", purpose: "interview_questions", n: 0, p50: 0, p95: 0, estimate: 6_000 });
  });
});
