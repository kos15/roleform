import { parseTestCase, snake, type CodeLanguage, type Signature, type TestCase } from "@/lib/domain/drill";
import { judgeResult, shownCase, type FunctionSignature, type MatchRule, type ProblemSignature, type ResultFrom } from "@/lib/domain/problem-signature";
import type { ProblemScript } from "./problem-runner";
import { javascriptSetup } from "./harness/javascript";

/**
 * F36 — everything needed to judge one signature problem, in any language.
 *
 * Plain data, so the page can hand it to the browser, where Python, Java and
 * C++ run. The same `judgeResult` decides there and here.
 */
export interface Judge {
  signature: ProblemSignature;
  resultFrom: ResultFrom;
  match: MatchRule;
  cases: JudgeCase[];
}

export interface JudgeCase {
  args: unknown[];
  expected: unknown;
  shown: string;
}

export function judgeCases(signature: ProblemSignature, tests: { args: unknown[]; expected: unknown }[]): JudgeCase[] {
  return tests.map((t) => ({ args: t.args, expected: t.expected, shown: shownCase(signature, t.args) }));
}

/** An F26 signature and its tests. `language` drops the tests that language can't hold. */
export function challengeJudge(s: Signature, tests: TestCase[], language?: CodeLanguage): Judge {
  const signature: FunctionSignature = { kind: "function", name: s.functionName, params: s.params, returns: s.returnType };
  const cases = judgeCases(signature, tests.flatMap((t) => parseTestCase(t, s, language) ?? []));
  return { signature, resultFrom: "return", match: "exact", cases };
}

/** The name a member's file must define, in that language's own style. */
export const entryName = (sig: ProblemSignature, python: boolean): string => (python && sig.kind === "function" ? snake(sig.name) : sig.name);

/** The same cases as scripts for the server's JavaScript sandbox. */
export function judgeScripts({ match, cases }: Judge): ProblemScript[] {
  return cases.map((c, i) => ({
    name: `Case ${i + 1}`,
    run: `return __call(${JSON.stringify(c.args)})`,
    expected: c.expected,
    shown: c.shown,
    accepts: (actual) => judgeResult(match, c.args, actual, c.expected),
  }));
}

export const judgeSetup = ({ signature, resultFrom }: Judge): string => javascriptSetup(signature, resultFrom);
