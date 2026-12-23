/**
 * F26 + F36 — the practice problems, checked by running every answer.
 *
 * Not a test suite (CLAUDE.md §11): it needs python3, a JDK and g++, so it is a
 * one-shot check run whenever a problem changes. Every test must fit its
 * problem's signature, and every reference answer must pass every test in all
 * four languages — a problem whose own answer fails would mark a correct
 * member wrong.
 *
 * JavaScript runs through the app's own QuickJS sandbox. A language whose tool
 * is missing is skipped, with a notice.
 *
 *   pnpm check:drill                 every problem
 *   pnpm check:drill graphs          one topic file
 *   pnpm check:drill two-sum subsets these problems
 */
import { spawnSync } from "node:child_process";
import { cpus } from "node:os";
import { fitsArgs, judgeResult } from "../../lib/domain/problem-signature";
import { judgeScripts, judgeSetup } from "../../lib/drill/judge";
import { runScripts } from "../../lib/drill/problem-runner";
import { findJudged, JUDGED } from "../../lib/drill/judged";
import { runNative, type NativeLanguage } from "./native";

const has = (command: string, flag: string) => spawnSync(command, [flag]).status === 0;
const TOOLS: Record<NativeLanguage, boolean> = {
  python: has("python3", "--version"),
  java: has("javac", "-version") && has("java", "-version"),
  cpp: has("g++", "--version"),
};

async function check(p: (typeof JUDGED)[number]): Promise<string[]> {
  const problems: string[] = [];
  const { judge } = p;
  judge.cases.forEach((c, i) => {
    if (!fitsArgs(judge.signature, c.args)) problems.push(`test ${i + 1} does not fit the signature`);
  });
  const tell = (language: string, i: number, actual: unknown) =>
    `[${language}] ${judge.cases[i].shown} → ${JSON.stringify(actual)} (want ${JSON.stringify(judge.cases[i].expected)})`;

  const js = await runScripts(p.solutions.javascript, judgeScripts(judge), judgeSetup(judge));
  if (js.error) problems.push(`[javascript] ${js.error}`);
  js.results.forEach((r, i) => {
    if (!r.passed) problems.push(tell("javascript", i, r.actual));
  });

  for (const language of ["python", "java", "cpp"] as const) {
    if (!TOOLS[language]) continue;
    const ran = await runNative(language, judge.signature, p.solutions[language], judge.resultFrom, judge.cases.map((c) => c.args));
    if (ran.error) problems.push(`[${language}] ${ran.error.split("\n").slice(0, 12).join("\n    ")}`);
    ran.results.forEach((r, i) => {
      const c = judge.cases[i];
      if (!r.ok || !judgeResult(judge.match, c.args, r.value, c.expected)) problems.push(tell(language, i, r.value));
    });
  }
  return problems;
}

async function main() {
  for (const [language, found] of Object.entries(TOOLS)) if (!found) console.log(`No ${language} toolchain here: ${language} answers skipped.`);
  const asked = process.argv.slice(2);
  const chosen = asked.length ? asked.flatMap(findJudged) : JUDGED;
  if (chosen.length === 0) throw new Error(`Nothing matches ${asked.join(", ")}`);

  let failed = 0;
  const queue = [...chosen];
  const work = async () => {
    for (let p = queue.shift(); p; p = queue.shift()) {
      const problems = await check(p);
      console.log(`${problems.length ? "✗" : "✓"} ${p.slug}${problems.map((x) => `\n    ${x}`).join("")}`);
      if (problems.length) failed++;
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, cpus().length >> 1) }, work));
  console.log(`\n${chosen.length} problems, ${failed} with a failure.`);
  process.exit(failed ? 1 : 0);
}

void main();
