import { describe, expect, it } from "vitest";
import { planTailorBatches, ROLE_BATCH_MAX } from "@/lib/domain/tailor-batches";
const R = { id: "r1", kind: "hard_skill" as const, text: "SQL", necessity: "required" as const, mentionCount: 1, skillName: null, evidenceQuote: "SQL" };
const t = (id: string, scopeRef: string, withReq = true) => ({ bullet: { id, text: `Bullet ${id} text`, scope: "work" as const, scopeRef, skillNames: [], recencyMonths: 1 }, requirement: withReq ? R : null });
const shape = (bs: ReturnType<typeof planTailorBatches>["batches"]) => bs.map((b) => [b.scopeRef, b.items.map((i) => [i.index, i.bullet.id])]);

describe("planTailorBatches", () => {
  it("a role call holds at most eight bullets", () => expect(ROLE_BATCH_MAX).toBe(8));
  it("groups by role in ranked order and never mixes roles", () => {
    const { batches, untargeted } = planTailorBatches([t("a1","work.0"), t("b1","work.1"), t("a2","work.0"), t("c1","projects.0"), t("b2","work.1")]);
    expect(shape(batches)).toEqual([["work.0", [[0,"a1"],[2,"a2"]]], ["work.1", [[1,"b1"],[4,"b2"]]], ["projects.0", [[3,"c1"]]]]);
    expect(untargeted).toEqual([]);
  });
  it("a bullet with no requirement never enters a batch", () => {
    const { batches, untargeted } = planTailorBatches([t("a1","work.0"), t("a2","work.0",false), t("b1","work.1",false)]);
    expect(shape(batches)).toEqual([["work.0", [[0,"a1"]]]]);
    expect(untargeted).toEqual([1, 2]);
  });
  it("chunks a role at the limit; chunks run in order of their first ranked bullet", () => {
    const targets = [...Array.from({ length: 9 }, (_, i) => t(`a${i}`, "work.0")), t("b0","work.1"), t("a9","work.0")];
    const { batches } = planTailorBatches(targets);
    expect(batches.map((b) => b.items.map((i) => i.index))).toEqual([[0,1,2,3,4,5,6,7],[8,10],[9]]);
    expect(batches.map((b) => b.scopeRef)).toEqual(["work.0","work.0","work.1"]);
  });
  it("honours a smaller max", () =>
    expect(planTailorBatches([t("a0","work.0"), t("a1","work.0"), t("a2","work.0")], 2).batches.map((b) => b.items.map((i) => i.index))).toEqual([[0,1],[2]]));
  it.each([0, -3])("a max of %i still terminates, one bullet per batch", (max) =>
    expect(planTailorBatches([t("a0","work.0"), t("a1","work.0")], max).batches.map((b) => b.items.map((i) => i.index))).toEqual([[0],[1]]));
  it("each item carries its own requirement", () => expect(planTailorBatches([t("a0","work.0")]).batches[0].items[0].requirement).toBe(R));
  it("nothing in, nothing out", () => expect(planTailorBatches([])).toEqual({ batches: [], untargeted: [] }));
});
