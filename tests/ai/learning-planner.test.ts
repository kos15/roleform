import { describe, expect, it } from "vitest";
import { learningPlanner, type LearningPlannerInput } from "@/lib/ai/agents/learning-planner";
import { LearningPlanSchema, type LearningPlanOut } from "@/lib/ai/schemas/learning-plan";
import { stepNote } from "@/lib/domain/selection";

const input: LearningPlannerInput = {
  jobTitle: "Backend Engineer",
  matchedStrengths: [],
  budgetMin: null,
  gaps: [
    {
      skillName: "Kubernetes",
      evidence: "none",
      requirementText: "Kubernetes",
      evidenceQuote: "Run services on Kubernetes",
      currentEvidence: null,
      existingBullet: null,
      material: { title: "K8s basics", author: null, entry: null, durationMin: 10, summary: null },
    },
  ],
};
const gap = {
  skillName: "Kubernetes",
  whyItMatters: "The team ships every service onto a cluster each day.",
  unlocksBulletDraft: "",
  materialNote: "Start here because it covers pods first.",
};
const plan = (over: Partial<typeof gap> = {}): LearningPlanOut => ({
  opening: "You already ship services. Running them on a cluster is the specific work left.",
  sequenceNote: "Kubernetes comes first because it is required.",
  gaps: [{ ...gap, ...over }],
});

describe("stepNote", () => {
  it("only gives the note to the course it was written about", () => {
    expect(stepNote({ courseId: "c1", notedCourseId: "c1", note: "n" })).toBe("n");
    expect(stepNote({ courseId: "c2", notedCourseId: "c1", note: "n" })).toBe("");
    expect(stepNote({ courseId: "c1", notedCourseId: null, note: "n" })).toBe("");
    expect(stepNote({ courseId: "c1", notedCourseId: "c1", note: undefined })).toBe("");
  });
});

describe("LearningPlanSchema", () => {
  it("accepts an empty staged bullet and asks for no quote and no resource id", () => {
    const parsed = LearningPlanSchema.parse(plan());
    expect(Object.keys(parsed.gaps[0]).sort()).toEqual(["materialNote", "skillName", "unlocksBulletDraft", "whyItMatters"]);
    expect(Object.keys(LearningPlanSchema.shape.gaps.element.shape).sort()).toEqual(["materialNote", "skillName", "unlocksBulletDraft", "whyItMatters"]);
  });
});

describe("LearningPlanner verify", () => {
  it("accepts a clean plan", async () => expect(await learningPlanner.verify!(plan(), input)).toBeNull());
  it("rejects a stray skill and a missing gap", async () => {
    const problem = await learningPlanner.verify!(plan({ skillName: "Terraform" }), input);
    expect(problem).toContain("Terraform");
    expect(problem).toContain("dropped these gaps: Kubernetes");
  });
  it("reads materialNote for odds talk and links", async () => {
    expect(await learningPlanner.verify!(plan({ materialNote: "This gives you a 70% chance of an interview." }), input)).toEqual(expect.any(String));
    expect(await learningPlanner.verify!(plan({ materialNote: "Read https://example.com first." }), input)).toEqual(expect.any(String));
  });
});

describe("LearningPlanner prefer: ask once for missing narrative, never fail", () => {
  const bound: LearningPlannerInput = { ...input, gaps: [{ ...input.gaps[0], existingBullet: { id: "b1", text: "Ran services in Docker." } }] };
  const draft = "Once you have built this, that bullet becomes running services on a cluster.";

  it("leaves verify passing and objects through prefer", async () => {
    const bare = plan({ materialNote: "" });
    expect(await learningPlanner.verify!(bare, bound)).toBeNull();
    expect(learningPlanner.prefer!(bare, bound)).toEqual(expect.any(String));
    expect(learningPlanner.prefer!(plan({ unlocksBulletDraft: " " }), bound)).toEqual(expect.any(String));
    expect(learningPlanner.prefer!(plan({ unlocksBulletDraft: draft }), bound)).toBeNull();
  });
  it("asks for nothing it was not given", () => {
    const none: LearningPlannerInput = { ...input, gaps: [{ ...input.gaps[0], material: null }] };
    expect(learningPlanner.prefer!(plan({ materialNote: "" }), none)).toBeNull();
  });
  it("keeps the first value when the rewrite misses more", () => {
    const one = plan();
    const two = plan({ materialNote: "" });
    expect(learningPlanner.worse!(two, one, bound)).toBe(true);
    expect(learningPlanner.worse!(one, two, bound)).toBe(false);
    expect(learningPlanner.worse!(one, one, bound)).toBe(false);
  });
});
