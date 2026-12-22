import { describe, expect, it, vi } from "vitest";

const { runAgent } = vi.hoisted(() => ({ runAgent: vi.fn() }));
vi.mock("@/lib/ai/agents/define", async (original) => ({ ...(await original<typeof import("@/lib/ai/agents/define")>()), runAgent }));

import { generateQuestions } from "@/lib/ai/services/interview";

const req = (id: string) => ({ id, kind: "hard_skill" as const, text: id, necessity: "required" as const, mentionCount: 1, skillName: null, evidenceQuote: id });
const bullet = (id: string) => ({ id, text: id, scope: "work" as const, scopeRef: "work.0", skillNames: [], recencyMonths: 1 });

describe("generateQuestions", () => {
  it("builds the mix and maps refs back to ids", async () => {
    runAgent.mockResolvedValue({ ok: true, value: { aiRunId: "run1", value: { questions: [
      { type: "technical", requirement: "R2", evidence: ["B1", "B2"], question: "Where do you look first?", whyTheyAsk: "w", frame: [], checkpoints: [], followUps: [], redFlag: "r" },
    ] } } });
    const r = await generateQuestions({
      clerkUserId: "u", analysisId: "a", jobTitle: "Backend Engineer", company: "Acme", seniority: "senior",
      requirements: [req("req-uuid-1"), req("req-uuid-2")], bullets: [bullet("blt-uuid-1"), bullet("blt-uuid-2")],
      absentRequirementIds: ["req-uuid-2"],
    });
    expect(runAgent.mock.calls[0][1]).toMatchObject({ seniority: "senior", mix: { technical: 3, system_design: 2, gap: 1, situational: 2 } });
    if (!r.ok) throw new Error("expected ok");
    expect(r.value.questions[0]).toMatchObject({ sourceRequirementId: "req-uuid-2", evidenceBulletIds: ["blt-uuid-1", "blt-uuid-2"], likely: true });
    expect(JSON.stringify(r.value.questions)).not.toMatch(/"[BR]\d+"/);
  });
});
