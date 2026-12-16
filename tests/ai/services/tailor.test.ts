import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/ai/agents/define", async (orig) => ({ ...(await orig<typeof import("@/lib/ai/agents/define")>()), runAgent: vi.fn() }));
vi.mock("@/lib/ai/typesafe/fabrication", () => ({ checkFabrication: vi.fn() }));
import * as define from "@/lib/ai/agents/define";
import * as jev from "@/lib/ai/typesafe/fabrication";
import { roleTailor } from "@/lib/ai/agents/role-tailor";
import { correctionFor } from "@/lib/ai/typesafe/verdict";
import { tailorRole, verbatimResult, type TailoredResult } from "@/lib/ai/services/tailor";

const runAgent = define.runAgent as unknown as ReturnType<typeof vi.fn>;
const checkWithJev = jev.checkFabrication as unknown as ReturnType<typeof vi.fn>;
const CLEAN = { flagged: false, p: 0.1, kind: "none", skipped: false };
const FLAG_TOOL = { flagged: true, p: 0.9, kind: "tool", skipped: false };
const bullet = (id: string, text: string, scopeRef = "work.0") => ({ id, text, scope: "work" as const, scopeRef, skillNames: [], recencyMonths: 6 });
const req = (id: string, text: string) => ({ id, kind: "hard_skill" as const, text, necessity: "required" as const, mentionCount: 1, skillName: null, evidenceQuote: text });
const B1 = bullet("b1", "Built weekly sales reports in Excel for the regional team.");
const B2 = bullet("b2", "Cut month-end close from 5 days to 3 with SQL checks.");
const B3 = bullet("b3", "Trained two new analysts on the reporting process.");
const items = [{ bullet: B1, requirement: req("r1", "Reporting in Excel") }, { bullet: B2, requirement: req("r2", "SQL") }, { bullet: B3, requirement: req("r3", "Mentoring") }];
const args = { clerkUserId: "u", analysisId: "a1", jobTitle: "Data Analyst", items, profileTerms: ["Excel", "SQL"] };
const RW = { b1: "Built weekly Excel sales reports for the regional team.", b2: "Cut month-end close from 5 days to 3 with SQL checks on the ledger.", b3: "Trained two new analysts on the reporting process and its checks." };
const BAD_B2 = "Cut month-end close from 5 days to 3 with SQL checks, saving 40 hours.";
const row = (id: keyof typeof RW, text = RW[id]) => ({ sourceBulletId: id, rewrittenText: text, transform: "rephrase" });
const ok = (bullets: object[], aiRunId: string, inputTokens = 300, outputTokens = 200) =>
  ({ ok: true, value: { value: { bullets }, aiRunId, retryCount: 0, inputTokens, outputTokens, cachedInputTokens: 0 } });
const pick = (r: { results: TailoredResult[] }, id: string) => r.results.find((x) => x.sourceBulletId === id)!;

beforeEach(() => { vi.clearAllMocks(); checkWithJev.mockResolvedValue(CLEAN); });

describe("tailorRole", () => {
  it("all clean: one call, input order kept, each bullet attributed to the call, tokens counted once", async () => {
    runAgent.mockResolvedValueOnce(ok([row("b3"), row("b1"), row("b2")], "run1"));
    const r = await tailorRole(args);
    expect(runAgent).toHaveBeenCalledTimes(1);
    expect(runAgent.mock.calls[0][0]).toBe(roleTailor);
    expect(runAgent.mock.calls[0][1]).toEqual({ jobTitle: "Data Analyst", items });
    expect(r.tokensUsed).toBe(500);
    expect(r.results.map((x) => [x.sourceBulletId, x.rewrittenText, x.targetsRequirementId, x.aiRunId, x.blockedBy])).toEqual([
      ["b1", RW.b1, "r1", "run1", []], ["b2", RW.b2, "r2", "run1", []], ["b3", RW.b3, "r3", "run1", []]]);
    const forB2 = checkWithJev.mock.calls.find((c) => c[0].source === B2.text)!;
    expect(forB2[0]).toEqual({ source: B2.text, profileTerms: ["Excel", "SQL"], postingTerms: ["SQL"] });
    expect(forB2[1]).toEqual({ text: RW.b2 });
  });
  it("an unchanged bullet is not sent to Jev", async () => {
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2"), { sourceBulletId: "b3", rewrittenText: B3.text, transform: "verbatim" }], "run1"));
    const r = await tailorRole(args);
    expect(checkWithJev).toHaveBeenCalledTimes(2);
    expect(pick(r, "b3")).toMatchObject({ transform: "verbatim", aiRunId: "run1", blockedBy: [] });
  });
  it("a guard failure sends only that bullet, with its own correction, into one repair call", async () => {
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2", BAD_B2), row("b3")], "run1"))
            .mockResolvedValueOnce(ok([row("b2")], "run2", 100, 50));
    const r = await tailorRole(args);
    expect(runAgent).toHaveBeenCalledTimes(2);
    expect(runAgent.mock.calls[1][1]).toEqual({ jobTitle: "Data Analyst", items: [{ ...items[1], correction: 'Remove "40" — number not present on the source bullet. Only what the source bullet states.' }] });
    expect(pick(r, "b2")).toMatchObject({ rewrittenText: RW.b2, aiRunId: "run2", blockedBy: [] });
    expect(pick(r, "b1").aiRunId).toBe("run1");
    expect(r.tokensUsed).toBe(650);
    expect(checkWithJev.mock.calls.filter((c) => c[0].source === B2.text)).toHaveLength(1); // round 1 stopped at the guard
  });
  it.each([
    ["a tone word", "Cut month-end close from 5 days to 3 with SQL checks, closing every weakness.", "Rewrite without"],
    ["a URL", "Cut month-end close from 5 days to 3 with SQL checks, see https://example.com/close.", "Remove every link"],
  ])("%s in one bullet repairs only that bullet", async (_n, badText, start) => {
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2", badText), row("b3")], "run1")).mockResolvedValueOnce(ok([row("b2")], "run2"));
    const r = await tailorRole(args);
    expect(runAgent).toHaveBeenCalledTimes(2);
    const repairItems = runAgent.mock.calls[1][1].items;
    expect(repairItems).toHaveLength(1);
    expect(repairItems[0].bullet.id).toBe("b2");
    expect(repairItems[0].correction.startsWith(start)).toBe(true);
    expect(pick(r, "b1")).toMatchObject({ aiRunId: "run1", blockedBy: [] });
    expect(pick(r, "b3")).toMatchObject({ aiRunId: "run1", blockedBy: [] });
    expect(pick(r, "b2")).toMatchObject({ rewrittenText: RW.b2, aiRunId: "run2", blockedBy: [] });
  });
  it("an unchanged bullet that contains a tone word skips the guard", async () => {
    const W = bullet("w1", "Remediated 14 SOX control deficiencies across three entities.");
    runAgent.mockResolvedValueOnce(ok([{ sourceBulletId: "w1", rewrittenText: W.text, transform: "verbatim" }], "run1"));
    const r = await tailorRole({ ...args, items: [{ bullet: W, requirement: items[0].requirement }] });
    expect(runAgent).toHaveBeenCalledTimes(1);
    expect(r.results[0]).toMatchObject({ aiRunId: "run1", blockedBy: [] });
  });
  it("a Jev flag is repaired with the fixed correction for its kind", async () => {
    const BAD_B1 = "Built weekly sales dashboards in Excel for the regional team.";
    checkWithJev.mockImplementation(async (_i, o) => (o.text === BAD_B1 ? FLAG_TOOL : CLEAN));
    runAgent.mockResolvedValueOnce(ok([row("b1", BAD_B1), row("b2"), row("b3")], "run1")).mockResolvedValueOnce(ok([row("b1")], "run2"));
    const r = await tailorRole(args);
    expect(runAgent.mock.calls[1][1].items).toEqual([{ ...items[0], correction: correctionFor(FLAG_TOOL as never) }]);
    expect(pick(r, "b1")).toMatchObject({ rewrittenText: RW.b1, aiRunId: "run2" });
  });
  it("still failing after the repair: verbatim, the reason kept, attributed to the repair call", async () => {
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2", BAD_B2), row("b3")], "run1")).mockResolvedValueOnce(ok([row("b2", BAD_B2)], "run2"));
    const r = await tailorRole(args);
    expect(runAgent).toHaveBeenCalledTimes(2);
    expect(pick(r, "b2")).toEqual(verbatimResult(B2, "r2", "run2", ["metric:40"]));
  });
  it("still flagged by Jev after the repair: verbatim with blockedBy checker", async () => {
    checkWithJev.mockImplementation(async (i) => (i.source === B1.text ? FLAG_TOOL : CLEAN));
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2"), row("b3")], "run1")).mockResolvedValueOnce(ok([row("b1")], "run2"));
    expect(pick(await tailorRole(args), "b1")).toEqual(verbatimResult(B1, "r1", "run2", ["checker"]));
  });
  it("a failed repair call keeps the first call's id and first-round reasons; clean bullets keep their rewrites", async () => {
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2", BAD_B2), row("b3")], "run1"))
            .mockResolvedValueOnce({ ok: false, error: { code: "schema_invalid", message: "x", failure: "verify" } });
    const r = await tailorRole(args);
    expect(pick(r, "b2")).toEqual(verbatimResult(B2, "r2", "run1", ["metric:40"]));
    expect(pick(r, "b1").rewrittenText).toBe(RW.b1);
    expect(r.tokensUsed).toBe(500);
  });
  it("model failure: every bullet verbatim, aiRunId null, no tokens, no checks", async () => {
    runAgent.mockResolvedValueOnce({ ok: false, error: { code: "model_failed", message: "busy", failure: "transient" } });
    const r = await tailorRole(args);
    expect(r).toEqual({ results: items.map((i) => verbatimResult(i.bullet, i.requirement.id, null, ["model_failed"])), tokensUsed: 0, tokensKnown: false });
    expect(checkWithJev).not.toHaveBeenCalled();
    expect(runAgent).toHaveBeenCalledTimes(1);
  });
  it("a failed repair call is not a known spend", async () => {
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2", BAD_B2), row("b3")], "run1"))
            .mockResolvedValueOnce({ ok: false, error: { code: "schema_invalid", message: "x", failure: "verify" } });
    expect((await tailorRole(args)).tokensKnown).toBe(false);
  });
  it("a clean run reports its tokens as known", async () => {
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2"), row("b3")], "run1"));
    expect((await tailorRole(args)).tokensKnown).toBe(true);
  });
  it("runs at most four Jev checks at once", async () => {
    const six = Array.from({ length: 6 }, (_, i) => ({ bullet: bullet(`m${i}`, `Shipped feature number ${i} for the team.`), requirement: items[0].requirement }));
    let inFlight = 0;
    let peak = 0;
    checkWithJev.mockImplementation(async () => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return CLEAN;
    });
    runAgent.mockResolvedValueOnce(ok(six.map((m) => ({ sourceBulletId: m.bullet.id, rewrittenText: `${m.bullet.text} Done.`, transform: "rephrase" })), "run1"));
    await tailorRole({ ...args, items: six });
    expect(checkWithJev).toHaveBeenCalledTimes(6);
    expect(peak).toBe(4);
  });
  it("no items: no call", async () => {
    expect(await tailorRole({ ...args, items: [] })).toEqual({ results: [], tokensUsed: 0, tokensKnown: true });
    expect(runAgent).not.toHaveBeenCalled();
  });
  it("refuses a batch that mixes roles or exceeds eight bullets", async () => {
    await expect(tailorRole({ ...args, items: [items[0], { ...items[2], bullet: bullet("b3", B3.text, "work.1") }] })).rejects.toThrow(/one role/);
    const nine = Array.from({ length: 9 }, (_, i) => ({ bullet: bullet(`n${i}`, `Shipped feature number ${i} for the team.`), requirement: items[0].requirement }));
    await expect(tailorRole({ ...args, items: nine })).rejects.toThrow(/at most 8/);
    expect(runAgent).not.toHaveBeenCalled();
  });
  it("verbatimResult is the member's own words", () =>
    expect(verbatimResult(B1, "r1", null, ["token_ceiling"])).toEqual({ sourceBulletId: "b1", originalText: B1.text, rewrittenText: B1.text, transform: "verbatim", targetsRequirementId: "r1", aiRunId: null, blockedBy: ["token_ceiling"] }));
});
