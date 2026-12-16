import { describe, expect, it } from "vitest";
import {
  RUN_ESTIMATE,
  SPEND,
  TOKEN_STAGES,
  WORST_CASE,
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
