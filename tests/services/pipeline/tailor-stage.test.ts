import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/services/tailor", async (orig) => ({
  ...(await orig<typeof import("@/lib/ai/services/tailor")>()),
  tailorRole: vi.fn(),
}));
import * as tailor from "@/lib/ai/services/tailor";
import { roleTailorCap } from "@/lib/ai/agents/role-tailor";
import { runTailorStage } from "@/lib/services/pipeline/tailor-stage";

const tailorRole = tailor.tailorRole as unknown as ReturnType<typeof vi.fn>;
const R = { id: "r1", kind: "hard_skill" as const, text: "SQL", necessity: "required" as const, mentionCount: 1, skillName: null, evidenceQuote: "SQL" };
const target = (id: string, scopeRef: string, withReq = true) => ({
  bullet: { id, text: `Original ${id}`, scope: "work" as const, scopeRef, skillNames: [], recencyMonths: 1 },
  requirement: withReq ? R : null,
});
const base = { clerkUserId: "u", analysisId: "a", jobTitle: "Analyst", scopedTerms: (ref: string) => [ref] };
/** What a clean tailorRole returns: every bullet rewritten, in the batch's own order. */
const rewriteAll = (tokensUsed: number, tokensKnown = true) =>
  async (a: { items: Array<{ bullet: { id: string; text: string }; requirement: { id: string } }> }) => ({
    results: a.items.map((i) => ({
      sourceBulletId: i.bullet.id, originalText: i.bullet.text, rewrittenText: `RW ${i.bullet.id}`,
      transform: "rephrase" as const, targetsRequirementId: i.requirement.id, aiRunId: "run", blockedBy: [],
    })),
    tokensUsed,
    tokensKnown,
  });

beforeEach(() => vi.clearAllMocks());

describe("runTailorStage", () => {
  it("writes each result back to its ranked slot, whichever role finishes first", async () => {
    // Ranked order interleaves two roles; work.0 is slow, so work.1 lands first.
    const targets = [target("a1", "work.0"), target("b1", "work.1"), target("a2", "work.0"), target("b2", "work.1")];
    tailorRole.mockImplementation(async (a) => {
      if (a.items[0].bullet.id === "a1") await new Promise((r) => setTimeout(r, 20));
      return rewriteAll(100)(a);
    });
    const out = await runTailorStage({ ...base, targets });
    expect(out.tailored.map((t) => [t.sourceBulletId, t.rewrittenText])).toEqual([
      ["a1", "RW a1"], ["b1", "RW b1"], ["a2", "RW a2"], ["b2", "RW b2"],
    ]);
    expect(out.ceilingHit).toBe(false);
    expect(tailorRole.mock.calls.map((c) => c[0].profileTerms)).toEqual([["work.0"], ["work.1"]]);
  });

  it("reports progress by bullets finished, ending at the total", async () => {
    tailorRole.mockImplementation(rewriteAll(100));
    const seen: Array<[number, number]> = [];
    await runTailorStage({ ...base, targets: [target("a1", "work.0"), target("b1", "work.1", false)], onProgress: (d, t) => seen.push([d, t]) });
    expect(seen.at(-1)).toEqual([2, 2]);
  });

  it("an all-untargeted run makes no model call and keeps every bullet verbatim", async () => {
    const out = await runTailorStage({ ...base, targets: [target("a1", "work.0", false), target("b1", "work.1", false)] });
    expect(tailorRole).not.toHaveBeenCalled();
    expect(out.tailored.map((t) => [t.sourceBulletId, t.transform, t.rewrittenText, t.aiRunId, t.blockedBy])).toEqual([
      ["a1", "verbatim", "Original a1", null, []], ["b1", "verbatim", "Original b1", null, []],
    ]);
    expect(out.ceilingHit).toBe(false);
  });

  it("past the ceiling, the remaining bullets go out verbatim with token_ceiling", async () => {
    const one = roleTailorCap(1);
    const targets = ["a", "b", "c", "d"].map((x, i) => target(`${x}1`, `work.${i}`));
    tailorRole.mockImplementation(rewriteAll(one));
    const out = await runTailorStage({ ...base, targets, ceiling: one * 2, concurrency: 1 });
    expect(tailorRole).toHaveBeenCalledTimes(2);
    expect(out.ceilingHit).toBe(true);
    expect(out.tailored.map((t) => [t.sourceBulletId, t.transform, t.blockedBy])).toEqual([
      ["a1", "rephrase", []], ["b1", "rephrase", []], ["c1", "verbatim", ["token_ceiling"]], ["d1", "verbatim", ["token_ceiling"]],
    ]);
  });

  it("with five workers, never starts more calls than the ceiling's reservations allow", async () => {
    const one = roleTailorCap(1);
    const targets = Array.from({ length: 8 }, (_, i) => target(`x${i}`, `work.${i}`));
    let inFlight = 0;
    let peak = 0;
    tailorRole.mockImplementation(async (a) => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return rewriteAll(one)(a);
    });
    const out = await runTailorStage({ ...base, targets, ceiling: one * 3, concurrency: 5 });
    expect(tailorRole).toHaveBeenCalledTimes(3);
    expect(peak).toBeLessThanOrEqual(3);
    expect(out.tailored.filter((t) => t.blockedBy.includes("token_ceiling"))).toHaveLength(5);
    expect(out.tailored).toHaveLength(8);
  });

  it("a failed call whose usage is unknown counts its reservation", async () => {
    const one = roleTailorCap(1);
    const targets = ["a", "b", "c"].map((x, i) => target(`${x}1`, `work.${i}`));
    tailorRole
      .mockImplementationOnce(async (a) => ({
        results: a.items.map((i: { bullet: { id: string; text: string } }) => ({
          sourceBulletId: i.bullet.id, originalText: i.bullet.text, rewrittenText: i.bullet.text, transform: "verbatim",
          targetsRequirementId: "r1", aiRunId: null, blockedBy: ["model_failed"],
        })),
        tokensUsed: 0,
        tokensKnown: false,
      }))
      .mockImplementation(rewriteAll(one));
    const out = await runTailorStage({ ...base, targets, ceiling: one * 2, concurrency: 1 });
    expect(tailorRole).toHaveBeenCalledTimes(2);
    expect(out.tailored[2].blockedBy).toEqual(["token_ceiling"]);
  });

  it("a thrown call stops the stage and rethrows", async () => {
    tailorRole.mockRejectedValue(new Error("boom"));
    await expect(runTailorStage({ ...base, targets: [target("a1", "work.0"), target("b1", "work.1")], concurrency: 1 })).rejects.toThrow("boom");
    expect(tailorRole).toHaveBeenCalledTimes(1);
  });

  it("a waiting higher-ranked batch is tailored before a later batch takes the freed room", async () => {
    const small = roleTailorCap(1);
    const big = roleTailorCap(8);
    const targets = [
      target("x1", "work.0"),
      ...Array.from({ length: 8 }, (_, i) => target(`y${i}`, "work.1")),
      target("z1", "work.2"),
    ];
    const order: string[] = [];
    tailorRole.mockImplementation(async (a) => {
      order.push(a.items[0].bullet.id);
      await new Promise((r) => setTimeout(r, 5));
      return rewriteAll(10)(a);
    });
    // Y fits only while X is settled; Z would fit beside X, so a worker that freed
    // X's room and grabbed Z first would strand Y behind it.
    await runTailorStage({ ...base, targets, ceiling: big + small - 1, concurrency: 2 });
    expect(order).toEqual(["x1", "y0", "z1"]);
  });

  it("a failed repair charges what the first call spent plus the reservation", async () => {
    const one = roleTailorCap(1);
    const targets = ["a", "b", "c"].map((x, i) => target(`${x}1`, `work.${i}`));
    tailorRole
      .mockImplementationOnce(async (a) => ({
        results: a.items.map((i: { bullet: { id: string; text: string } }) => ({
          sourceBulletId: i.bullet.id, originalText: i.bullet.text, rewrittenText: i.bullet.text, transform: "verbatim",
          targetsRequirementId: "r1", aiRunId: "run", blockedBy: ["guard"],
        })),
        tokensUsed: 10,
        tokensKnown: false,
      }))
      .mockImplementation(rewriteAll(one));
    // Charged one+10 then one: a third call needs 3*one+10, over 3*one+5. Charging only
    // max(10, one) would let it through.
    const out = await runTailorStage({ ...base, targets, ceiling: one * 3 + 5, concurrency: 1 });
    expect(tailorRole).toHaveBeenCalledTimes(2);
    expect(out.tailored[2].blockedBy).toEqual(["token_ceiling"]);
  });
});
