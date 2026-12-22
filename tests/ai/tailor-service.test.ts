import { afterEach, describe, expect, it, vi } from "vitest";

const { runAgent } = vi.hoisted(() => ({ runAgent: vi.fn() }));
vi.mock("@/lib/services/features", () => ({ featureEnabled: vi.fn().mockResolvedValue(true) }));
vi.mock("@/lib/db", () => ({ db: { aiRun: { create: vi.fn().mockResolvedValue({ id: "run1" }) } } }));
vi.mock("@/lib/ai/agents/define", async (original) => ({ ...(await original<typeof import("@/lib/ai/agents/define")>()), runAgent }));

import { bulletTailor, settleRewrite } from "@/lib/ai/agents/bullet-tailor";
import { tailorBullet } from "@/lib/ai/services/tailor";
import { SKIPPED } from "@/lib/ai/typesafe/verdict";

const SOURCE = "Built weekly sales reports in Excel for the regional team.";
const input = {
  jobTitle: "Data Analyst",
  bullet: { id: "blt-uuid-1", text: SOURCE, scope: "work" as const, scopeRef: "work.0", skillNames: [], recencyMonths: 1 },
  requirement: { id: "r1", kind: "hard_skill" as const, text: "Reporting in Excel", necessity: "required" as const, mentionCount: 1, skillName: null, evidenceQuote: "Excel" },
  profileTerms: ["Excel"],
};
const out = (transform: "verbatim" | "rephrase" | "requantify" | "omit", rewrittenText: string) => ({ transform, rewrittenText });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("settleRewrite", () => {
  it("keeps the member's words for verbatim, omit and an unchanged rephrase", () => {
    expect(settleRewrite(out("verbatim", "stray text that is not theirs"), SOURCE)).toEqual({ text: SOURCE, transform: "verbatim" });
    expect(settleRewrite(out("rephrase", `  ${SOURCE} `), SOURCE)).toEqual({ text: SOURCE, transform: "verbatim" });
    expect(settleRewrite(out("omit", ""), SOURCE)).toEqual({ text: SOURCE, transform: "omit" });
  });
  it("passes a real rewrite through, trimmed", () => {
    expect(settleRewrite(out("rephrase", " Reported weekly sales in Excel. "), SOURCE)).toEqual({ text: "Reported weekly sales in Excel.", transform: "rephrase" });
  });
});

describe("BulletTailor", () => {
  it("verify settles first: empty verbatim passes, an empty or fabricated rephrase is sent back", async () => {
    expect(await bulletTailor.verify!(out("verbatim", ""), input)).toBeNull();
    expect(await bulletTailor.verify!(out("rephrase", ""), input)).toEqual(expect.any(String));
    expect(await bulletTailor.verify!(out("rephrase", "Built weekly sales dashboards in PowerBI for the regional team."), input)).toContain("PowerBI");
  });
  it("skips the Jev check when the text is unchanged", async () => {
    // With a key, a check that runs does reach for the network.
    vi.stubEnv("TYPESAFE_API_KEY", "test-key");
    const fetch = vi.fn().mockRejectedValue(new Error("no network"));
    vi.stubGlobal("fetch", fetch);
    for (const o of [out("verbatim", ""), out("omit", ""), out("rephrase", SOURCE)]) {
      expect(await bulletTailor.checker!.run(input, o, { clerkUserId: "u" })).toEqual(SKIPPED);
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it("sends a real rephrase, settled, to the Jev check", async () => {
    vi.stubEnv("TYPESAFE_API_KEY", "test-key");
    const fetch = vi.fn().mockRejectedValue(new Error("no network"));
    vi.stubGlobal("fetch", fetch);
    await bulletTailor.checker!.run(input, out("rephrase", "  Reported weekly sales in Excel.  "), { clerkUserId: "u" });
    expect(fetch).toHaveBeenCalledTimes(1);
    const body = String(fetch.mock.calls[0][1].body);
    expect(body).toContain('"Reported weekly sales in Excel."');
    expect(body).toContain("Reporting in Excel");
  });
});

describe("tailorBullet", () => {
  const call = () => tailorBullet({ clerkUserId: "u", analysisId: "a", ...input });
  const answered = (value: object) => ({ ok: true, value: { value, aiRunId: "run1", inputTokens: 1, outputTokens: 1 } });

  it("sets the source bullet id itself, and stores the source for verbatim", async () => {
    runAgent.mockResolvedValueOnce(answered(out("verbatim", "")));
    const r = await call();
    expect(r.ok && r.value).toMatchObject({ sourceBulletId: "blt-uuid-1", rewrittenText: SOURCE, transform: "verbatim" });
  });
  it("falls back to verbatim when the call fails", async () => {
    runAgent.mockResolvedValueOnce({ ok: false, error: { code: "model_failed" } });
    const r = await call();
    expect(r.ok && r.value).toMatchObject({ sourceBulletId: "blt-uuid-1", rewrittenText: SOURCE, transform: "verbatim" });
  });
  it("stores the source when the rewrite adds a tool the profile does not state", async () => {
    runAgent.mockResolvedValueOnce(answered(out("rephrase", "Built weekly sales dashboards in PowerBI for the regional team.")));
    const r = await call();
    expect(r.ok && r.value).toMatchObject({ rewrittenText: SOURCE, transform: "verbatim" });
    expect(r.ok && r.value.blockedBy.join()).toContain("PowerBI");
  });
});
