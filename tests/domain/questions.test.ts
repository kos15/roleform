import { describe, expect, it } from "vitest";
import { toQuestionRows } from "@/lib/domain/questions";

const base = { type: "technical", text: "How would you shard a table taking 50k writes/s?", likely: true, whyTheyAsk: "The posting names 50k writes/s.",
  frame: ["Name the shard key","Say how it rebalances","Name the failure mode"], evidenceBulletIds: ["b1"], sourceRequirementText: "",
  checkpoints: ["Names the shard key","Says how it rebalances","Names a failure mode"], followUps: ["What if one shard runs hot?"], redFlag: "Answers with a definition and no trade-off" };

describe("toQuestionRows", () => {
  it("maps ordinal, checkpoints, follow-ups, red flag and the requirement id", () => {
    const rows = toQuestionRows({ clerkUserId: "user_1", analysisId: "an1", questions: [base, { ...base, sourceRequirementText: "React at scale" }] as never, requirementIdByText: new Map([["React at scale", "r1"]]) });
    expect(rows[0]).toEqual({ clerkUserId: "user_1", analysisId: "an1", ordinal: 0, type: "technical", text: base.text, likely: true, whyTheyAsk: base.whyTheyAsk, frame: base.frame,
      evidenceBulletIds: ["b1"], sourceRequirementId: null, checkpoints: base.checkpoints, followUps: base.followUps, redFlag: base.redFlag });
    expect(rows[1]).toMatchObject({ ordinal: 1, sourceRequirementId: "r1" });
  });
});
