import { CHALLENGE_MINUTES, parseTestCase, snake, starterCode, type CodeLanguage, type Difficulty } from "@/lib/domain/drill";
import { SAMPLE_CASES, type ProblemCard, type ProblemLanguage, type ProblemTrack } from "@/lib/domain/problems";
import { BANK, type BankProblem } from "./bank";
import { JS_BANK, type JsProblem } from "./js-bank";
import type { ProblemScript } from "./problem-runner";

/**
 * F35 — the practice library: the F26 DSA bank and the JavaScript set, in one
 * shape. Curated and fixed, so the list, a run and a submission cost no model
 * call. Server only by use: it holds every answer, so a browser gets
 * `problemCard` or the page's own view, never a `Problem`.
 */
export interface Problem {
  slug: string;
  title: string;
  blurb: string;
  track: ProblemTrack;
  difficulty: Difficulty;
  topic: string;
  statement: string;
  constraints: string[];
  examples: { input: string; output: string; explanation: string }[];
  hints: string[];
  approach: string;
  optimalTime: string;
  optimalSpace: string;
  starters: Partial<Record<ProblemLanguage, string>>;
  /** Java and C++ answers are there to read; only `starters` languages run. */
  solutions: Partial<Record<CodeLanguage, string>>;
  scripts: ProblemScript[];
  /** Set when the problem also runs in Python, in the browser. */
  python: { entry: string; cases: { args: unknown[]; expected: unknown; shown: string }[] } | null;
}

const BLURB_MAX = 160;

/** A statement up to the sentence that says what to return, as plain text. */
function blurbOf(statement: string): string {
  const sentences = statement.replace(/`/g, "").match(/[\s\S]+?[.?!](?=\s|$)\s*/g) ?? [statement];
  const task = sentences.findIndex((x) => /\breturn\b/i.test(x));
  const first = sentences.slice(0, Math.max(0, task) + 1).join("").trim();
  return first.length <= BLURB_MAX ? first : `${first.slice(0, BLURB_MAX - 1).trimEnd()}…`;
}

function fromBank(p: BankProblem): Problem {
  const cases = p.tests.flatMap((test) => {
    const c = parseTestCase(test, p.signature);
    if (!c) return [];
    const shown = p.signature.params.map((param, i) => `${param.name} = ${JSON.stringify(c.args[i])}`).join(", ");
    return [{ ...c, shown }];
  });
  const { functionName } = p.signature;
  return {
    ...p,
    blurb: blurbOf(p.statement),
    track: "dsa",
    starters: { javascript: starterCode(p.signature, "javascript"), python: starterCode(p.signature, "python") },
    scripts: cases.map((c, i) => ({
      name: `Case ${i + 1}`,
      run: `return ${functionName}(...${JSON.stringify(c.args)})`,
      expected: c.expected,
      shown: c.shown,
    })),
    python: { entry: snake(functionName), cases },
  };
}

function fromJs({ starter, solution, tests, ...p }: JsProblem): Problem {
  return { ...p, track: "javascript", starters: { javascript: starter }, solutions: { javascript: solution }, scripts: tests, python: null };
}

/** The two sets interleaved, so the opening screen shows both kinds. */
function interleave(a: Problem[], b: Problem[]): Problem[] {
  const out: Problem[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) out.push(...[b[i], a[i]].filter(Boolean));
  return out;
}

const LEVELS: Difficulty[] = ["easy", "medium", "hard"];
const dsa = BANK.map(fromBank);
const js = JS_BANK.map(fromJs);

/** Easy first, both tracks mixed within a level. */
export const PROBLEMS: Problem[] = LEVELS.flatMap((level) =>
  interleave(dsa.filter((p) => p.difficulty === level), js.filter((p) => p.difficulty === level)),
);

const bySlug = new Map(PROBLEMS.map((p) => [p.slug, p]));

export function findProblem(slug: string): Problem | null {
  return bySlug.get(slug) ?? null;
}

export function problemCard(p: Problem): ProblemCard {
  return {
    slug: p.slug,
    title: p.title,
    blurb: p.blurb,
    track: p.track,
    difficulty: p.difficulty,
    topic: p.topic,
    languages: Object.keys(p.starters) as ProblemLanguage[],
    minutes: CHALLENGE_MINUTES[p.difficulty],
  };
}

/** The cases "Run" tries; "Submit" runs every one. */
export function sampleOf<T>(cases: T[]): T[] {
  return cases.slice(0, SAMPLE_CASES);
}
