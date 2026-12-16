import { describe, expect, it } from "vitest";
import { hasLearningGaps } from "@/lib/domain/severity";
import type { DomainBullet, DomainCoverageItem, DomainRequirement } from "@/lib/domain/types";

const req = (over: Partial<DomainRequirement> = {}): DomainRequirement => ({
  id: "r1",
  kind: "hard_skill",
  text: "PostgreSQL experience",
  necessity: "required",
  mentionCount: 1,
  skillName: "PostgreSQL",
  evidenceQuote: "PostgreSQL experience",
  ...over,
});

const bullet = (text: string): DomainBullet => ({
  id: "b1",
  text,
  scope: "work",
  scopeRef: "Acme",
  skillNames: ["PostgreSQL"],
  recencyMonths: 12,
});

const evidenced: DomainCoverageItem = {
  requirementId: "r1",
  status: "evidenced",
  evidenceBulletIds: ["b1"],
  rationale: "",
};

const base = {
  requirements: [req()],
  coverage: [evidenced],
  profileSkillNames: ["PostgreSQL"],
  jobTitle: "Backend Engineer",
  skillIdByName: new Map([["PostgreSQL", "s1"]]),
};

describe("hasLearningGaps", () => {
  it("an evidenced but unquantified bullet still leaves a gap to plan", () => {
    expect(
      hasLearningGaps({ ...base, bullets: [bullet("Designed PostgreSQL schemas for the billing service")] }),
    ).toBe(true);
  });

  it("a quantified bullet closes the gap", () => {
    expect(
      hasLearningGaps({ ...base, bullets: [bullet("Cut PostgreSQL query time by 40% on the billing service")] }),
    ).toBe(false);
  });

  it("a requirement with no known skill id cannot become a gap", () => {
    expect(
      hasLearningGaps({
        ...base,
        skillIdByName: new Map(),
        bullets: [bullet("Designed PostgreSQL schemas for the billing service")],
      }),
    ).toBe(false);
  });

  it("a discriminatory requirement never becomes a gap", () => {
    expect(
      hasLearningGaps({
        ...base,
        requirements: [req({ text: "Must be under 30 years old", evidenceQuote: "Must be under 30 years old" })],
        coverage: [],
        bullets: [],
      }),
    ).toBe(false);
  });
});
