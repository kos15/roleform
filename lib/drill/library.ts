import { CHALLENGE_MINUTES, type CodeLanguage, type Difficulty } from "@/lib/domain/drill";
import { starterFor } from "@/lib/domain/problem-signature";
import { PROBLEM_LANGUAGES, SAMPLE_CASES, type ProblemCard, type ProblemLanguage, type ProblemTrack } from "@/lib/domain/problems";
import { JS_BANK, type JsProblem } from "./js-bank";
import { judgeScripts, judgeSetup, type Judge } from "./judge";
import { JUDGED, type Judged } from "./judged";
import type { ProblemScript } from "./problem-runner";
import type { Growth } from "./sheet/types";

export { growthCases } from "./sheet/growth";

/**
 * F35, F36 — the practice library: the DSA problems and the JavaScript set, in one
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
  solutions: Partial<Record<CodeLanguage, string>>;
  scripts: ProblemScript[];
  /** Loads before the member's JavaScript: node classes and the helpers `scripts` call. */
  setup: string;
  /** How a result is judged in a browser language. Null on the JavaScript track, whose tests are scripts. */
  judge: Judge | null;
  growth: Growth | null;
}

const BLURB_MAX = 160;

/** A statement up to the sentence that says what to return, as plain text. */
function blurbOf(statement: string): string {
  const sentences = statement.replace(/`/g, "").match(/[\s\S]+?[.?!](?=\s|$)\s*/g) ?? [statement];
  const task = sentences.findIndex((x) => /\breturn\b/i.test(x));
  const first = sentences.slice(0, Math.max(0, task) + 1).join("").trim();
  return first.length <= BLURB_MAX ? first : `${first.slice(0, BLURB_MAX - 1).trimEnd()}…`;
}

function fromJudged(p: Judged): Problem {
  const starters = Object.fromEntries(PROBLEM_LANGUAGES.map((l) => [l, starterFor(p.judge.signature, l)]));
  return { ...p, blurb: blurbOf(p.statement), track: "dsa", starters, scripts: judgeScripts(p.judge), setup: judgeSetup(p.judge) };
}

function fromJs({ starter, solution, tests, ...p }: JsProblem): Problem {
  return { ...p, track: "javascript", starters: { javascript: starter }, solutions: { javascript: solution }, scripts: tests, setup: "", judge: null, growth: null };
}

/** The two sets interleaved, so the opening screen shows both kinds. */
function interleave(a: Problem[], b: Problem[]): Problem[] {
  const out: Problem[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) out.push(...[b[i], a[i]].filter(Boolean));
  return out;
}

const LEVELS: Difficulty[] = ["easy", "medium", "hard"];
const dsa = JUDGED.map(fromJudged);
const js = JS_BANK.map(fromJs);

/** Easy first, both tracks mixed within a level. */
export const PROBLEMS: Problem[] = LEVELS.flatMap((level) =>
  interleave(dsa.filter((p) => p.difficulty === level), js.filter((p) => p.difficulty === level)),
);

const bySlug = new Map(PROBLEMS.map((p) => [p.slug, p]));

export function findProblem(slug: string): Problem | null {
  return bySlug.get(slug) ?? null;
}

/** How many cases a full run has in this language, or null where the problem isn't offered in it. */
export function casesIn(p: Problem, language: ProblemLanguage): number | null {
  return p.starters[language] === undefined ? null : p.scripts.length;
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
