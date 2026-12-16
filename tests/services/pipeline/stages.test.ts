import { describe, expect, it } from "vitest";
import { RUN_STAGES, STAGES } from "@/lib/services/pipeline/stages";

describe("stages", () => {
  it("the run is three stages; prep and learning are drawn on first open", () => {
    expect(RUN_STAGES.map((s) => s.key)).toEqual(["reading", "matching", "rewriting"]);
  });
  it("STAGES stays four long for the health lines", () => {
    expect(STAGES.length).toBe(4);
  });
});
