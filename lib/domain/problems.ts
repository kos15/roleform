/**
 * F35 — the practice library, the pure half.
 *
 * Filters, status, streaks, the comparison a test rests on, and the shapes the
 * actions accept. Every number is a count (N16). Imports nothing from db, ai,
 * services, supabase or next (CLAUDE.md §10).
 */
import { z } from "zod";
import { DIFFICULTIES, MAX_CODE_CHARS, type Difficulty } from "./drill";
import { isTimeZone } from "./reminders";

export const PROBLEM_TRACKS = ["dsa", "javascript"] as const;
export type ProblemTrack = (typeof PROBLEM_TRACKS)[number];
export const TRACK_LABEL: Record<ProblemTrack, string> = { dsa: "DSA", javascript: "JavaScript" };

/** Only languages we execute: a green tick here always means the tests ran. The same four as the database's `code_language`. */
export const PROBLEM_LANGUAGES = ["javascript", "python", "java", "cpp"] as const;
export type ProblemLanguage = (typeof PROBLEM_LANGUAGES)[number];

/** The DSA topics, in the order to learn them. The JavaScript set keeps its own. */
export const SHEET_TOPICS = [
  "Foundations",
  "Arrays",
  "Linked lists",
  "Strings",
  "Stacks and queues",
  "Binary search",
  "Two pointers and sliding window",
  "Binary trees",
  "Binary search trees",
  "Heaps",
  "Backtracking",
  "Greedy",
  "Dynamic programming",
  "Graphs",
] as const;

/** What the list needs. No tests, hints or solutions ever ride along. */
export interface ProblemCard {
  slug: string;
  title: string;
  blurb: string;
  track: ProblemTrack;
  difficulty: Difficulty;
  topic: string;
  languages: ProblemLanguage[];
  minutes: number;
}

/* ------------------------------------------------------------------ status */

export type ProblemStatus = "solved" | "attempted";

/** One full pass is solved for good; a later failing run does not take it back. */
export function statusBySlug(groups: { slug: string; passed: number; total: number }[]): Map<string, ProblemStatus> {
  const out = new Map<string, ProblemStatus>();
  for (const g of groups) {
    if (g.passed === g.total) out.set(g.slug, "solved");
    else if (!out.has(g.slug)) out.set(g.slug, "attempted");
  }
  return out;
}

/* ----------------------------------------------------------------- filters */

export const STATUS_FILTERS = ["all", "new", "attempted", "solved", "saved"] as const;
export const PROBLEM_SORTS = ["default", "topic", "easiest", "hardest"] as const;

export interface ProblemFilter {
  q: string;
  track: ProblemTrack | "all";
  difficulty: Difficulty | "all";
  status: (typeof STATUS_FILTERS)[number];
  sort: (typeof PROBLEM_SORTS)[number];
  topics: string[];
}

export const DEFAULT_PROBLEM_FILTER: ProblemFilter = {
  q: "",
  track: "all",
  difficulty: "all",
  status: "all",
  sort: "default",
  topics: [],
};

export function filterProblems(
  cards: ProblemCard[],
  state: { status: Map<string, ProblemStatus>; bookmarked: Set<string> },
  filter: ProblemFilter,
): ProblemCard[] {
  const q = filter.q.trim().toLowerCase();
  const kept = cards.filter((c) => {
    if (filter.track !== "all" && c.track !== filter.track) return false;
    if (filter.difficulty !== "all" && c.difficulty !== filter.difficulty) return false;
    if (filter.topics.length > 0 && !filter.topics.includes(c.topic)) return false;
    if (filter.status === "saved" && !state.bookmarked.has(c.slug)) return false;
    if (filter.status === "new" && state.status.has(c.slug)) return false;
    if ((filter.status === "solved" || filter.status === "attempted") && state.status.get(c.slug) !== filter.status) return false;
    return q === "" || `${c.title} ${c.topic} ${c.blurb}`.toLowerCase().includes(q);
  });
  // "topic" is grouped on screen by groupByTopic, not re-ordered here.
  if (filter.sort === "default" || filter.sort === "topic") return kept;
  const dir = filter.sort === "easiest" ? 1 : -1;
  const rank = (c: ProblemCard) => DIFFICULTIES.indexOf(c.difficulty);
  return kept.sort((a, b) => dir * (rank(a) - rank(b)));
}

/** The filter as a query string, defaults left out, so a bare list has a bare address. */
export function filterToQuery(f: ProblemFilter): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q);
  for (const key of ["track", "difficulty", "status", "sort"] as const) {
    if (f[key] !== DEFAULT_PROBLEM_FILTER[key]) p.set(key, f[key]);
  }
  for (const t of f.topics) p.append("topic", t);
  return p.toString();
}

export function filterFromQuery(p: { get(k: string): string | null; getAll(k: string): string[] }): ProblemFilter {
  const pick = <T extends string>(key: string, allowed: readonly T[], fallback: T): T =>
    allowed.find((a) => a === p.get(key)) ?? fallback;
  return {
    q: p.get("q") ?? "",
    track: pick("track", ["all", ...PROBLEM_TRACKS], "all"),
    difficulty: pick("difficulty", ["all", ...DIFFICULTIES], "all"),
    status: pick("status", STATUS_FILTERS, "all"),
    sort: pick("sort", PROBLEM_SORTS, "default"),
    topics: p.getAll("topic"),
  };
}

/** Learning order: the sheet's topics, then any others as first seen. */
function byTopic(cards: ProblemCard[]): [string, ProblemCard[]][] {
  const groups = new Map<string, ProblemCard[]>(SHEET_TOPICS.map((t) => [t, []]));
  for (const c of cards) {
    const group = groups.get(c.topic);
    if (group) group.push(c);
    else groups.set(c.topic, [c]);
  }
  return [...groups].filter(([, list]) => list.length > 0);
}

export function topicCounts(cards: ProblemCard[]): { topic: string; count: number }[] {
  return byTopic(cards).map(([topic, list]) => ({ topic, count: list.length }));
}

/** The list under headings: easy first within a topic, ties left as they were. */
export function groupByTopic(
  cards: ProblemCard[],
  status: Map<string, ProblemStatus>,
): { topic: string; cards: ProblemCard[]; solved: number }[] {
  const rank = (c: ProblemCard) => DIFFICULTIES.indexOf(c.difficulty);
  return byTopic(cards).map(([topic, list]) => ({
    topic,
    cards: list.sort((a, b) => rank(a) - rank(b)),
    solved: list.filter((c) => status.get(c.slug) === "solved").length,
  }));
}

/* ----------------------------------------------------------------- streaks */

/** Local calendar day as a day number, so neighbours differ by exactly one whatever the clocks did. */
function dayNumber(d: Date, tz: string): number {
  const [y, m, day] = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(d)
    .split("-")
    .map(Number);
  return Date.UTC(y, m - 1, day) / 86_400_000;
}

/** Days in a row with a submission. The current run holds through today until midnight. */
export function dayStreaks(timestamps: Date[], timeZone: string, now: Date): { current: number; longest: number } {
  const tz = isTimeZone(timeZone) ? timeZone : "UTC";
  const days = [...new Set(timestamps.map((t) => dayNumber(t, tz)))].sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  days.forEach((d, i) => {
    run = i > 0 && d === days[i - 1] + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  const last = days.at(-1);
  const alive = last !== undefined && dayNumber(now, tz) - last <= 1;
  return { current: alive ? run : 0, longest };
}

/* -------------------------------------------------------------- comparison */

/** Deep equality on JSON values: key order ignored, floats within a hair. */
export function sameJson(a: unknown, b: unknown): boolean {
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return a === b;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => Object.hasOwn(y, k) && sameJson(x[k], y[k]));
}

/* --------------------------------------------------------------------- run */

export interface ProblemCaseResult {
  name: string;
  passed: boolean;
  input: string;
  expected: string;
  actual: string;
  logs: string[];
}

export interface ProblemRun {
  results: ProblemCaseResult[];
  passed: number;
  total: number;
  /** Output printed outside any test. */
  logs: string[];
  /** Set when the file itself didn't run, so no test did. */
  error: string | null;
  /** With `error`: the code was never reached, so the run says nothing about it. A runtime that didn't load, say. */
  neverRan?: true;
}

/** Test scripts are stored on one line; a member reads them one statement at a time. */
export function oneStatementPerLine(script: string): string {
  let depth = 0;
  let quote = "";
  let out = "";
  for (let i = 0; i < script.length; i++) {
    const ch = script[i];
    out += ch;
    if (quote) {
      if (ch === quote && script[i - 1] !== "\\") quote = "";
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") quote = ch;
    else if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth--;
    const blockEnds = ch === "}" && /^ (return|const|let|await|for|try|if)\b/.test(script.slice(i + 1));
    if (depth === 0 && (ch === ";" || blockEnds) && script[i + 1] === " ") {
      out += "\n";
      i++;
    }
  }
  return out;
}

/** "Run" tries the first few; "Submit" runs them all. */
export const SAMPLE_CASES = 3;
export const MAX_NOTES_CHARS = 4_000;
export const MAX_PROBLEM_SECONDS = 86_400;

/* ------------------------------------------------------------------- views */

/** What the list and a problem page read of the member's own rows. */
export interface LibraryState {
  status: Record<string, ProblemStatus>;
  bookmarked: string[];
  /** When each submission was made, newest first. The browser counts the days in its own time zone. */
  activity: string[];
}

export interface SubmissionView {
  id: string;
  language: ProblemLanguage;
  code: string;
  passed: number;
  total: number;
  secondsUsed: number | null;
  createdAt: string;
}

export interface ProblemState {
  bookmarked: boolean;
  notes: string;
  submissions: SubmissionView[];
}

/* ------------------------------------------------------------------ inputs */

const Slug = z.string().regex(/^[a-z0-9-]{1,80}$/);
const Code = z.string().max(MAX_CODE_CHARS).refine((c) => c.trim().length > 0);

export const RunProblemInput = z.object({ slug: Slug, code: Code }).strict();

export const SubmitProblemInput = z
  .object({
    slug: Slug,
    language: z.enum(PROBLEM_LANGUAGES),
    code: Code,
    secondsUsed: z.number().int().min(0).max(MAX_PROBLEM_SECONDS).optional(),
    /** Every language but JavaScript runs in the browser, so its counts come from there. */
    browserRun: z
      .object({ passed: z.number().int().min(0), total: z.number().int().min(1).max(50) })
      .strict()
      .refine((r) => r.passed <= r.total)
      .optional(),
  })
  .strict();

export const ProblemProgressInput = z
  .object({ slug: Slug, bookmarked: z.boolean().optional(), notes: z.string().max(MAX_NOTES_CHARS).optional() })
  .strict()
  .refine((v) => v.bookmarked !== undefined || v.notes !== undefined);
