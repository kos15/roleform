/**
 * F36 — every problem says how its own answer grows, and the visualiser is what
 * a member checks that against. So the two must agree, for all of them.
 */
import { describe, expect, it } from "vitest";
import { JUDGED } from "@/lib/drill/judged";
import { growthCases } from "@/lib/drill/sheet/growth";
import { measureJs } from "@/lib/drill/trace/measure";

describe("our own answers, measured", () => {
  it.each(JUDGED.map((p) => [p.slug, p] as const))("%s", (_, p) => {
    const m = measureJs(p.judge, p.solutions.javascript, growthCases(p.growth));
    expect(m.unknown, "calls the visualiser can't price").toEqual([]);
    expect({ time: m.time, space: m.space }).toEqual({ time: p.growth.time, space: p.growth.space });
  });
});
