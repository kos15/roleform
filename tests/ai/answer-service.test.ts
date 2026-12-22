import { beforeEach, describe, expect, it, vi } from "vitest";

const { runAgent } = vi.hoisted(() => ({ runAgent: vi.fn() }));
vi.mock("@/lib/ai/agents/define", async (original) => ({ ...(await original<typeof import("@/lib/ai/agents/define")>()), runAgent }));

import { answerGrader } from "@/lib/ai/agents/answer-grader";
import { answerWriter } from "@/lib/ai/agents/answer-writer";
import { assemblePrompt } from "@/lib/ai/prompts/assemble";
import { generateAnswer } from "@/lib/ai/services/answer";

const bullet = (id: string, text: string) => ({ id, text, scope: "work" as const, scopeRef: "work.0", skillNames: [], recencyMonths: 1 });
const cited = bullet("uuid-cited", "Rebuilt the checkout page.");
const other = bullet("uuid-other", "Mentored two interns.");
const question = (type: string) => ({ type, text: "Q?", whyTheyAsk: "w", frame: ["a"] });
const base = { jobTitle: "Frontend Engineer", company: "Acme", seniority: null, evidenceBullets: [cited], otherBullets: [other], requirementText: null };

describe("answer writer prompt", () => {
  const prompt = (type: string) => assemblePrompt(answerWriter, { ...base, question: question(type) });

  it("numbers bullets on across both lists, with no ids", () => {
    const p = prompt("technical");
    expect(p).toContain("- B1 :: Rebuilt the checkout page.");
    expect(p).toContain("- B2 :: Mentored two interns.");
    expect(p).not.toContain("id=");
  });

  it.each([
    ["behavioral", "Shape: the sections are the beats of a story the candidate tells: set the scene, the hard decision, what happened, what changed after. Say what each beat must contain and which detail only the candidate can supply. Never supply it for them."],
    ["situational", "Shape: the order of actions: what you check first, the call you make, who you tell, what would change your mind."],
    ["system_design", "Shape: clarify scope and scale, the core design, the part that breaks first, the trade-off you accept."],
    ["technical", "Shape: the direct answer, the mechanism underneath, where it stops being true."],
    ["culture", "Shape: a specific reason grounded in the posting, then what kind of evidence belongs there. The candidate's own evidence goes in resumeHooks, never in a section."],
  ])("states the shape of a %s answer", (type, line) => {
    const p = prompt(type);
    expect(p).toContain(line);
    expect(p.match(/Shape:/g)).toHaveLength(1);
  });

  it("a gap question has no shape line", () => expect(prompt("gap")).not.toContain("Shape:"));
});

it("the grader reads bullet text without ids", () => {
  const p = assemblePrompt(answerGrader, {
    ...base,
    question: { ...question("technical"), redFlag: null },
    rubric: { points: ["a", "b", "c"], source: "checkpoints" as const },
    answerText: "I would measure first.",
  });
  expect(p).toContain("- Rebuilt the checkout page.");
  expect(p).toContain("- Mentored two interns.");
  expect(p).not.toMatch(/id=/);
});

describe("generateAnswer", () => {
  beforeEach(() => runAgent.mockReset());
  const generate = async (hooks: string[], bullets: typeof base.evidenceBullets = [cited], rest = [other]) => {
    runAgent.mockResolvedValue({
      ok: true,
      value: { aiRunId: "run1", value: { headline: "h", sections: [], keyConcepts: [], resumeHooks: hooks.map((b) => ({ bullet: b, useIt: "u" })) } },
    });
    const r = await generateAnswer({ ...base, evidenceBullets: bullets, otherBullets: rest, clerkUserId: "u", analysisId: "a", question: question("technical") });
    if (!r.ok) throw new Error("expected ok");
    return r.value.answer.resumeHooks;
  };

  it("maps a ref back to its bullet id", async () => {
    expect(await generate(["B2"])).toEqual([{ bulletId: "uuid-other", useIt: "u" }]);
  });
  it("drops an unknown ref", async () => {
    expect(await generate(["B9", "B1"])).toEqual([{ bulletId: "uuid-cited", useIt: "u" }]);
  });
  it("with no bullets there are no hooks", async () => {
    expect(await generate(["B1"], [], [])).toEqual([]);
  });
});
