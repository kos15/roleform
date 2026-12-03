/**
 * Interview practice rules (F34). PURE.
 *
 * Ratings, the blister pack, weakest areas, the 8-week heat map and streak,
 * the question pool, the quote filter and the action input schemas. Every
 * number here is a count (N16); nothing is a score.
 *
 * This module is PURE. It imports nothing from db, ai (except pure Zod
 * types), supabase or next.
 */
import { z } from "zod";
import { isTimeZone } from "./reminders";
import type { InterviewQuestionOut } from "@/lib/ai/schemas/interview-questions";

export type PracticeRating = "weak" | "shaky" | "nailed";
export type PracticeType = InterviewQuestionOut["type"];

export const TYPE_ORDER: PracticeType[] = [
  "technical",
  "system_design",
  "behavioral",
  "situational",
  "culture",
  "gap",
];

export interface AttemptFact {
  questionId: string;
  rating: PracticeRating | null;
  createdAt: Date;
}

/** The question's own three checkpoints; an older question falls back to its frame. */
export function checkpointsFor(q: { checkpoints: string[]; frame: string[] }): {
  points: string[];
  source: "checkpoints" | "frame";
} {
  return q.checkpoints.length > 0
    ? { points: q.checkpoints, source: "checkpoints" }
    : { points: q.frame, source: "frame" };
}

/** Latest rated attempt per question. A graded-only attempt (rating null) never changes it. */
export function currentRatings(attempts: AttemptFact[]): Map<string, PracticeRating> {
  const latest = new Map<string, { rating: PracticeRating; at: number }>();
  for (const a of attempts) {
    if (a.rating === null) continue;
    const at = a.createdAt.getTime();
    const cur = latest.get(a.questionId);
    if (!cur || at > cur.at) latest.set(a.questionId, { rating: a.rating, at });
  }
  return new Map([...latest].map(([id, v]) => [id, v.rating]));
}

export interface BlisterRow {
  type: PracticeType;
  pills: { id: string; rating: PracticeRating | null }[];
  nailed: number;
  total: number;
}

export function blisterByType(
  questions: { id: string; type: PracticeType }[],
  ratings: Map<string, PracticeRating>,
): BlisterRow[] {
  const rows: BlisterRow[] = [];
  for (const type of TYPE_ORDER) {
    const pills = questions
      .filter((q) => q.type === type)
      .map((q) => ({ id: q.id, rating: ratings.get(q.id) ?? null }));
    if (pills.length === 0) continue;
    rows.push({
      type,
      pills,
      nailed: pills.filter((p) => p.rating === "nailed").length,
      total: pills.length,
    });
  }
  return rows;
}

export function weakestAreas(
  rows: BlisterRow[],
  max = 3,
): { type: PracticeType; weak: number; shaky: number }[] {
  return rows
    .map((r) => ({
      type: r.type,
      weak: r.pills.filter((p) => p.rating === "weak").length,
      shaky: r.pills.filter((p) => p.rating === "shaky").length,
    }))
    .filter((r) => r.weak + r.shaky > 0)
    .sort((a, b) => b.weak - a.weak || b.shaky - a.shaky)
    .slice(0, max);
}

export function practiceCounts(
  questionIds: string[],
  ratings: Map<string, PracticeRating>,
): { nailed: number; shaky: number; weak: number; notYet: number; total: number } {
  const c = { nailed: 0, shaky: 0, weak: 0, notYet: 0, total: questionIds.length };
  for (const id of questionIds) {
    const r = ratings.get(id);
    if (r) c[r]++;
    else c.notYet++;
  }
  return c;
}

export function nailedLine(nailed: number, total: number): string {
  return `${nailed} of ${total} nailed`;
}

export interface PracticeDay {
  day: string;
  count: number;
}

export const HEAT_DAYS = 56;

function dayKey(d: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** The last 56 local days, oldest first, each with its attempt count. */
export function practiceDays(timestamps: Date[], timeZone: string, now: Date): PracticeDay[] {
  const tz = isTimeZone(timeZone) ? timeZone : "UTC";
  const [y, m, d] = dayKey(now, tz).split("-").map(Number);
  const days: PracticeDay[] = [];
  for (let i = HEAT_DAYS - 1; i >= 0; i--) {
    days.push({ day: new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10), count: 0 });
  }
  const byDay = new Map(days.map((x) => [x.day, x]));
  for (const t of timestamps) {
    const hit = byDay.get(dayKey(t, tz));
    if (hit) hit.count++;
  }
  return days;
}

export function heatLevel(count: number): 0 | 1 | 2 | 3 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  return 3;
}

/** Consecutive practice days ending today, or yesterday if today is still empty. */
export function streak(days: PracticeDay[]): number {
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let n = 0;
  for (; i >= 0 && days[i].count > 0; i--) n++;
  return n;
}

export interface PoolFilter {
  pool: PracticeType | "all" | "starred";
  skipNailed: boolean;
  weakShakyOnly: boolean;
}

export const DEFAULT_FILTER: PoolFilter = { pool: "all", skipNailed: false, weakShakyOnly: false };

/** The filter to start a session with: the member's own if it matches something, else the open one. */
export function startableFilter(
  questions: { id: string; type: PracticeType }[],
  ratings: Map<string, PracticeRating>,
  starred: Set<string>,
  filter: PoolFilter,
): PoolFilter {
  return practicePool(questions, ratings, starred, filter).length > 0 ? filter : DEFAULT_FILTER;
}

export function practicePool(
  questions: { id: string; type: PracticeType }[],
  ratings: Map<string, PracticeRating>,
  starred: Set<string>,
  filter: PoolFilter,
): string[] {
  return questions
    .filter((q) => {
      if (filter.pool === "starred") {
        if (!starred.has(q.id)) return false;
      } else if (filter.pool !== "all" && q.type !== filter.pool) return false;
      const r = ratings.get(q.id);
      if (filter.skipNailed && r === "nailed") return false;
      if (filter.weakShakyOnly && r !== "weak" && r !== "shaky") return false;
      return true;
    })
    .map((q) => q.id);
}

/** A random id from the pool that is not the current one, unless it is the only one. */
export function pickNext(
  ids: string[],
  currentId: string | null,
  random: () => number = Math.random,
): string | null {
  if (ids.length === 0) return null;
  const others = ids.filter((id) => id !== currentId);
  if (others.length === 0) return ids[0];
  return others[Math.min(others.length - 1, Math.floor(random() * others.length))];
}

function foldQuotes(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/‹/g, "<")
    .replace(/›/g, ">")
    .replace(/\s+/g, " ");
}

export function normaliseQuote(s: string): string {
  return foldQuotes(s).replace(/^[\s"'.,;:!?]+|[\s"'.,;:!?]+$/g, "");
}

/** Drop, never repair: keep only quotes the typed answer actually contains. */
export function dropUnquoted<
  G extends { factCorrections: { claim: string }[]; unbackedClaims: string[] },
>(grade: G, answerText: string): G {
  const haystack = foldQuotes(answerText);
  const present = (quote: string) => {
    const q = normaliseQuote(quote);
    return q.length > 0 && haystack.includes(q);
  };
  // The grader reads the answer with < > shown as ‹ ›; a surviving quote goes back to the member's own characters.
  const restore = (q: string) => q.replace(/‹/g, "<").replace(/›/g, ">");
  return {
    ...grade,
    factCorrections: grade.factCorrections.filter((c) => present(c.claim)).map((c) => ({ ...c, claim: restore(c.claim) })),
    unbackedClaims: grade.unbackedClaims.filter(present).map(restore),
  };
}

export function checkpointsMet(grade: { checkpoints: { met: boolean }[] }): number {
  return grade.checkpoints.filter((c) => c.met).length;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export const TIMER_PRESETS = [120, 300, 600] as const;

export const UNBACKED_NOTE =
  "Your profile does not show this. Say it only if it is true, and if it is, add it to your profile so every draft can use it.";

const Rating = z.enum(["weak", "shaky", "nailed"]);

export const SaveAttemptInput = z
  .object({
    questionId: z.string().uuid(),
    attemptId: z.string().uuid().optional(),
    rating: Rating.optional(),
    checkpointsTicked: z.tuple([z.boolean(), z.boolean(), z.boolean()]).optional(),
    secondsUsed: z.number().int().min(0).max(3600).optional(),
  })
  .strict()
  .refine((v) => v.attemptId !== undefined || v.rating !== undefined, {
    message: "A new attempt needs a rating",
  })
  .refine((v) => v.checkpointsTicked === undefined || v.rating !== undefined, {
    message: "Ticks come with a rating",
  });

export const QuestionPracticeInput = z
  .object({
    questionId: z.string().uuid(),
    starred: z.boolean().optional(),
    notes: z.string().max(2000).optional(),
  })
  .strict();

export const GradeAttemptInput = z
  .object({
    questionId: z.string().uuid(),
    attemptId: z.string().uuid().optional(),
    answerText: z.string().trim().min(50).max(4000),
  })
  .strict();
