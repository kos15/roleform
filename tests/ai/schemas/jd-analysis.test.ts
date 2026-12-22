import { expect, it } from "vitest";
import { JdAnalysisSchema } from "@/lib/ai/schemas/jd-analysis";
import { readStageState } from "@/lib/services/pipeline/stages";

it("the posting reader writes meta and requirements, nothing else", () => {
  expect(Object.keys(JdAnalysisSchema.shape)).toEqual(["meta", "requirements"]);
});

it("an old row carrying usedRegions still reads", () => {
  expect(readStageState({ usedRegions: ["Skills"], truncated: true, protectedNotice: "n", injection: ["override"] })).toEqual({
    truncated: true,
    protectedNotice: "n",
    injection: ["override"],
  });
});
