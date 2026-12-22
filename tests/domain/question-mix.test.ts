import { describe, expect, it } from "vitest";
import { isEngineeringTitle, mixDistance, mixProblem, questionMix } from "@/lib/domain/question-mix";
import type { QuestionType } from "@/lib/ai/schemas/interview-questions";

const m = (title: string, seniority: string | null, absentCount = 5) =>
  Object.values(questionMix({ title, seniority, absentCount }));

describe("questionMix", () => {
  it.each(["mid", "senior", "staff", "lead", "director", "unstated", null])("engineering %s", (s) => {
    expect(m("Backend Engineer", s)).toEqual([3, 2, 3, 1, 1, 2]);
  });

  it("junior, intern and non-engineering rows", () => {
    expect(m("Backend Engineer", "junior")).toEqual([4, 1, 3, 1, 1, 2]);
    expect(m("Software Engineer", "intern")).toEqual([4, 0, 3, 2, 1, 2]);
    expect(m("Product Manager", "senior")).toEqual([3, 0, 4, 2, 1, 2]);
  });

  it("unused gap slots go to situational, then technical", () => {
    expect(m("Backend Engineer", "senior", 1)).toEqual([3, 2, 3, 2, 1, 1]);
    expect(m("Backend Engineer", "senior", 0)).toEqual([4, 2, 3, 2, 1, 0]);
  });

  it("always sums to twelve", () => {
    for (const title of ["Backend Engineer", "Product Manager"])
      for (const seniority of ["intern", "junior", "mid", "senior", "staff", "lead", "director", "unstated", null])
        for (let absentCount = 0; absentCount <= 3; absentCount++)
          expect(m(title, seniority, absentCount).reduce((a, b) => a + b, 0)).toBe(12);
  });
});

describe("isEngineeringTitle", () => {
  it.each([
    "Full-Stack Developer", "SRE II", "Solutions Architect", "Data Scientist", "Engineering Manager", "Front End Lead",
    "Software Engineer, Sales Platform", "Backend Engineer – Recruiting Tools",
    "Software Engineer - Recruitment Platform", "Backend Engineer, Recruiter Tools", "Software Engineer, Business Development Tools",
  ])("yes: %s", (t) => expect(isEngineeringTitle(t)).toBe(true));

  it.each([
    "Sales Engineer", "Pre-Sales Engineer", "Business Developer", "Developer Relations Manager", "Developer Advocate",
    "Technical Recruiter", "Engineering Recruiter", "Sales Engineer, EMEA", "Product Manager", "Data Analyst", "Engineered Wood Buyer", "",
  ])("no: %s", (t) => expect(isEngineeringTitle(t)).toBe(false));
});

describe("mixProblem", () => {
  const mix = questionMix({ title: "Backend Engineer", seniority: "mid", absentCount: 2 });
  const types = (Object.keys(mix) as QuestionType[]).flatMap((t) => Array<QuestionType>(mix[t]).fill(t));

  it("is null when the counts match, in any order", () => expect(mixProblem(mix, [...types].reverse())).toBeNull());

  it("writes the count sentence otherwise", () => {
    expect(mixProblem(mix, [...types.slice(1), "gap"])).toBe(
      "Write exactly 12 questions: 3 technical, 2 system_design, 3 behavioral, 1 situational, 1 culture, 2 gap.",
    );
  });

  it("leaves zero counts out", () => {
    const none = questionMix({ title: "Product Manager", seniority: "mid", absentCount: 0 });
    expect(mixProblem(none, [])).toBe("Write exactly 12 questions: 4 technical, 4 behavioral, 3 situational, 1 culture.");
  });
});

describe("mixDistance", () => {
  const mix = { technical: 2, system_design: 0, behavioral: 1, situational: 0, culture: 0, gap: 0 };

  it("sums how far each family's count is from the mix", () => {
    expect(mixDistance(mix, ["behavioral", "technical", "technical"])).toBe(0);
    expect(mixDistance(mix, ["technical", "gap", "behavioral"])).toBe(2);
    expect(mixDistance(mix, [])).toBe(3);
  });
});
