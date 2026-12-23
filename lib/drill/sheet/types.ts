import type { CodeLanguage, Difficulty } from "@/lib/domain/drill";
import type { GrowthClass } from "@/lib/domain/complexity";
import type { MatchRule, ProblemSignature, ResultFrom } from "@/lib/domain/problem-signature";
import type { SHEET_TOPICS } from "@/lib/domain/problems";

/**
 * F36 — one problem of the practice sheet. One file per topic in this folder.
 *
 * Statements, tests and answers are our own wording; no company names, no
 * source named. `pnpm check:drill` runs every answer in all four languages.
 * Slugs are permanent: members' rows point at them.
 */
export interface SheetProblem {
  slug: string;
  title: string;
  difficulty: Difficulty;
  topic: (typeof SHEET_TOPICS)[number];
  /** Markdown with `code`. Say what to return in a sentence that contains "return". */
  statement: string;
  constraints: string[];
  examples: { input: string; output: string; explanation: string }[];
  signature: ProblemSignature;
  /** Left out: "return". */
  resultFrom?: ResultFrom;
  /** Left out: "exact". */
  match?: MatchRule;
  /**
   * At least five, the first three the simplest. A function's args are its arguments (plus the hidden number last,
   * when there is an oracle). A class's are `[initArgs, [[method, ...args], ...]]`, and `expected` lists one result
   * per call, null for a void one.
   */
  tests: { args: unknown[]; expected: unknown }[];
  hints: [string, string, string];
  approach: string;
  optimalTime: string;
  optimalSpace: string;
  growth: Growth;
  solutions: Record<CodeLanguage, string>;
}

export interface Growth {
  /** What n counts, in the problem's own words: "items in nums", "rows (the grid is n × n)". */
  size: string;
  /** What our own answer shows when it is measured on `input`. Memory counts the answer but not the input. */
  time: GrowthClass;
  space: GrowthClass;
  /** Left out: [8, 16, 32, 64, 128, 256]. Give five or more small sizes when the work is exponential. */
  sizes?: number[];
  /** Arguments of size n that make the work show: usually the worst case. `rand` is seeded, 0 ≤ rand() < 1. */
  input: (n: number, rand: () => number) => unknown[];
}
