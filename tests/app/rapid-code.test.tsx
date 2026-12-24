/** F26 — the coding challenge: every language runs, and what a run reported reaches the review. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const db = vi.hoisted(() => ({ codingChallenge: { findFirst: vi.fn() }, codeAttempt: { create: vi.fn() } }));
const ai = vi.hoisted(() => ({ generateRevisionDeck: vi.fn(), generateQuizRound: vi.fn(), generateChallenge: vi.fn(), reviewCode: vi.fn() }));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/services/auth", () => ({
  requireUser: async () => ({ ok: true, value: "user_1" }),
  checkPracticeAllowance: vi.fn(),
  checkTokenAllowance: async () => ({ ok: true, value: true }),
}));
vi.mock("@/lib/services/features", () => ({ requireFeature: async () => ({ ok: true, value: true }) }));
vi.mock("@/lib/services/rate-limit", () => ({ rateLimit: () => ({ allowed: true }), LIMITS: { drill: {}, drillRun: {} } }));
vi.mock("@/lib/ai/services/drill", () => ai);
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }) }));

import { CodeChallenge, TestResults, reportOf } from "@/app/(app)/analysis/[id]/rapid/code/code-challenge";
import { submitChallenge } from "@/app/actions/drill";
import { getChallengeView } from "@/lib/db/queries/drill";
import { CODE_LANGUAGES, type CodeLanguage } from "@/lib/domain/drill";

(globalThis as { React?: typeof React }).React = React;

const row = (language: CodeLanguage) => ({
  id: "ch1", analysisId: "an1", source: "bank", bankSlug: "two-sum", body: null, difficulty: "easy", language, minutes: 15,
  createdAt: new Date(), hintsRevealed: 0, solutionRevealedAt: null, attempts: [],
});
const review = {
  analysis: "It keeps each number it has seen in a map and looks for the other half as it goes.",
  timeComplexity: "O(n)", spaceComplexity: "O(n)", timeVerdict: "optimal", spaceVerdict: "optimal", correctness: "partially_correct",
  edgeCases: [], strengths: [], improvements: ["Name the map for what it holds."],
};
const view = async (language: CodeLanguage) => (db.codingChallenge.findFirst.mockResolvedValue(row(language)), (await getChallengeView("user_1", "ch1"))!);

beforeEach(() => {
  vi.resetAllMocks();
  ai.reviewCode.mockResolvedValue({ ok: true, value: { review, aiRunId: "run1" } });
  db.codeAttempt.create.mockImplementation(async ({ data }) => ({ id: "at1", createdAt: new Date(), ...data }));
});

describe("the challenge a page is given", () => {
  it.each(["python", "java", "cpp"] as const)("%s comes with everything its tests need", async (language) => {
    const v = await view(language);
    expect(v.judge?.cases).toHaveLength(v.testCount);
    expect(v.testCount).toBeGreaterThan(3);
  });
  it("JavaScript keeps its tests on the server", async () => {
    expect(await view("javascript")).toMatchObject({ judge: null });
  });
});

describe("the screen", () => {
  const html = (initial: Awaited<ReturnType<typeof view>> | null) => renderToStaticMarkup(createElement(CodeChallenge, { analysisId: "an1", summaries: [], initial, bank: [] }));

  it.each(CODE_LANGUAGES)("%s has Run tests, and says where they run", async (language) => {
    const page = html(await view(language));
    expect(page).toContain("Run tests");
    expect(page).toContain(language === "javascript" ? "in a sandbox" : "in your browser");
    expect(page).not.toMatch(/reviewed by reading|isn.{1,6}t executed/i);
  });
  it("says what the first run downloads", async () => {
    expect(html(await view("java"))).toContain("the Java compiler, about 3 MB");
    expect(html(await view("cpp"))).toContain("the C++ compiler, about 25 MB");
    expect(html(await view("javascript"))).not.toContain("downloads");
    expect(html(null)).toContain("the Python runtime, about 10 MB");
  });
});

describe("what a run in the browser reports", () => {
  const result = (passed: boolean, i: number) => ({ name: `Case ${i}`, passed, input: `n = ${i}`, expected: "1", actual: "2", logs: ["noise"] });
  const run = (over: object) => ({ results: [], passed: 0, total: 6, logs: [], error: null, ...over });

  it("the counts, with the first three failures and nothing they printed", () => {
    const report = reportOf(run({ results: [true, false, false, false, false, true].map(result), passed: 2 }));
    expect(report).toEqual({ passed: 2, total: 6, failing: [1, 2, 3].map((i) => ({ passed: false, input: `n = ${i}`, expected: "1", actual: "2" })) });
  });
  it("what stopped the code, and nothing at all when the runtime never loaded", () => {
    expect(reportOf(run({ error: "Line 3: expected ';'" }))).toEqual({ error: "Line 3: expected ';'" });
    expect(reportOf(run({ error: "The C++ compiler couldn't load.", neverRan: true }))).toBeNull();
    expect(reportOf(null)).toBeNull();
  });
});

describe("results", () => {
  const page = (run: { passed: number; total: number }) => renderToStaticMarkup(createElement(TestResults, { run: { results: [], ...run } }));
  it("never calls no tests at all a pass", () => {
    expect(page({ passed: 3, total: 3 })).toContain("3 of 3 tests passed");
    expect(page({ passed: 0, total: 0 })).toContain("None of this problem&#x27;s tests can run in this language");
    expect(page({ passed: 0, total: 0 })).not.toContain("tests passed");
  });
});

describe("submitting", () => {
  const code = "class Solution { }";
  const saved = () => db.codeAttempt.create.mock.calls[0][0].data;

  it.each(["java", "cpp"] as const)("%s: the browser's counts reach the review and the record", async (language) => {
    const total = (await view(language)).testCount;
    const failing = [{ passed: false, input: "nums = [1]", expected: "[]", actual: "null" }];
    const r = await submitChallenge("ch1", code, { passed: total - 1, total, failing });
    expect(r.ok).toBe(true);
    expect(ai.reviewCode.mock.calls[0][0].tests).toEqual({ passed: total - 1, total, failing });
    expect(saved()).toMatchObject({ testsPassed: total - 1, testsTotal: total });
  });
  it("code that didn't run is recorded without counts, and with the reason", async () => {
    await view("cpp");
    await submitChallenge("ch1", code, { error: "Line 3: expected ';'" });
    expect(ai.reviewCode.mock.calls[0][0].tests).toEqual({ error: "Line 3: expected ';'" });
    expect(saved()).toMatchObject({ testsPassed: null, testsTotal: null });
    expect(saved().evaluation.reasons[0]).toBe("No tests counted. Line 3: expected ';'");
  });
  it("keeps a report short, whatever the browser sent", async () => {
    await view("cpp");
    await submitChallenge("ch1", code, { error: "x".repeat(5_000) });
    expect((ai.reviewCode.mock.calls[0][0].tests as { error: string }).error).toHaveLength(600);
  });
  it("takes no counts for another number of tests, and no report about JavaScript", async () => {
    await view("java");
    await submitChallenge("ch1", code, { passed: 1, total: 1, failing: [] });
    expect(ai.reviewCode.mock.calls[0][0].tests).toBeNull();
    await view("javascript");
    await submitChallenge("ch1", "function twoSum() { return []; }", { error: "made up" });
    expect(ai.reviewCode.mock.calls[1][0].tests).toMatchObject({ passed: 0 });
  });
});
