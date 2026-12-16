import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import type { DomainCoverageItem, DomainRequirement } from "@/lib/domain/types";
import type { LazyStageRows } from "@/lib/domain/lazy-stages";
import type { MatchableCourse } from "@/lib/catalog/match";
import {
  StoredHooksSchema,
  StoredSectionsSchema,
  type AnswerSection,
  type ResumeHook,
} from "@/lib/ai/schemas/question-answer";

/** Every query scopes by clerkUserId. See queries/profile.ts for why. */

export async function listAnalyses(clerkUserId: string, limit = 50) {
  return db.analysis.findMany({
    where: { clerkUserId },
    // `queuedAt` because a run parked against the token wall is also `parsing`,
    // and History labelling it "Analysing" said the opposite of the truth: it
    // has not started, nothing has been charged, and it never will start on its
    // own (F19).
    select: {
      id: true,
      company: true,
      title: true,
      score: true,
      status: true,
      queuedAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

/** The member's newest finished analysis, for links that open a tool on it. */
export async function latestReadyAnalysisId(clerkUserId: string): Promise<string | null> {
  const row = await db.analysis.findFirst({
    where: { clerkUserId, status: "ready" },
    select: { id: true },
    orderBy: { createdAt: "desc" },
  });
  return row?.id ?? null;
}

export async function findByContentHash(clerkUserId: string, contentHash: string) {
  return db.analysis.findFirst({ where: { clerkUserId, contentHash } });
}

export async function getAnalysis(clerkUserId: string, analysisId: string) {
  return db.analysis.findFirst({ where: { clerkUserId, id: analysisId } });
}

export async function getRequirements(
  clerkUserId: string,
  analysisId: string,
): Promise<DomainRequirement[]> {
  const rows = await db.jdRequirement.findMany({
    where: { clerkUserId, analysisId },
    include: { skill: { select: { name: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    text: r.text,
    necessity: r.necessity,
    mentionCount: r.mentionCount,
    evidenceQuote: r.evidenceQuote,
    skillName: r.skill?.name ?? null,
  }));
}

export async function getCoverage(
  clerkUserId: string,
  analysisId: string,
): Promise<DomainCoverageItem[]> {
  const rows = await db.coverageItem.findMany({ where: { clerkUserId, analysisId } });
  return rows.map((r) => ({
    requirementId: r.requirementId,
    status: r.status,
    evidenceBulletIds: r.evidenceBulletIds,
    rationale: r.rationale,
  }));
}

export async function getBulletTexts(
  clerkUserId: string,
  ids: string[],
): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await db.experienceBullet.findMany({
    where: { clerkUserId, id: { in: ids } },
    select: { id: true, text: true },
  });
  return new Map(rows.map((r) => [r.id, r.text]));
}

export async function getDrafts(clerkUserId: string, analysisId: string) {
  return db.resumeDraft.findMany({ where: { clerkUserId, analysisId } });
}

export async function getDraft(clerkUserId: string, draftId: string) {
  return db.resumeDraft.findFirst({ where: { clerkUserId, id: draftId } });
}

/**
 * How much sits behind each tab, for the counts in the tab bar.
 *
 * Three counts rather than three full reads — this runs in the analysis layout,
 * on every tab navigation, and the rows themselves are fetched by whichever tab
 * actually renders them. A tab reading zero is information: a surface that
 * failed to generate says so before you click it.
 */
export async function getTabCounts(clerkUserId: string, analysisId: string) {
  const where = { clerkUserId, analysisId };
  const [resumes, questions, gaps, roadmap, decks, rounds, challenges, nextRound, site] = await Promise.all([
    db.resumeDraft.count({ where }),
    db.interviewQuestion.count({ where }),
    db.skillGap.count({ where }),
    db.roadmap.findFirst({ where, select: { items: { select: { doneAt: true } } } }),
    db.revisionDeck.count({ where }),
    db.quizRound.count({ where }),
    db.codingChallenge.count({ where }),
    db.interviewRound.findFirst({
      where: { ...where, status: "upcoming", scheduledAt: { gt: new Date() } },
      orderBy: { scheduledAt: "asc" },
      select: { scheduledAt: true, timeZone: true },
    }),
    // F28: one build per account, not per analysis.
    db.portfolioSite.findUnique({ where: { clerkUserId }, select: { status: true } }),
  ]);
  // null before a roadmap is built (F21) — the tab reads "—", not "0 of 0".
  const roadmapProgress = roadmap
    ? { done: roadmap.items.filter((i) => i.doneAt !== null).length, total: roadmap.items.length }
    : null;
  // F29: the tab says when the next round is, in the zone it was booked in.
  const next = nextRound
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: nextRound.timeZone,
        weekday: "short",
        day: "numeric",
        month: "short",
      }).format(nextRound.scheduledAt)
    : null;
  return {
    resumes,
    questions,
    gaps,
    roadmapProgress,
    drills: decks + rounds + challenges,
    nextRound: next,
    portfolioBuilt: site?.status === "ready",
  };
}

/**
 * Whether Prep's and Learning's rows exist. An older deploy's run can write them
 * after the marker backfill without setting a marker, so "settled" is markers OR
 * rows (lib/domain/lazy-stages.ts).
 */
export async function getLazyStageRows(clerkUserId: string, analysisId: string): Promise<LazyStageRows> {
  const where = { clerkUserId, analysisId };
  const [question, plan] = await Promise.all([
    db.interviewQuestion.findFirst({ where, select: { id: true } }),
    db.learningPlan.findFirst({ where, select: { id: true } }),
  ]);
  return { questions: question !== null, learningPlan: plan !== null };
}

export async function getTailoredBullets(clerkUserId: string, draftId: string) {
  return db.tailoredBullet.findMany({
    where: { clerkUserId, draftId },
    orderBy: { ordinal: "asc" },
  });
}

export async function getQuestions(clerkUserId: string, analysisId: string) {
  return db.interviewQuestion.findMany({
    where: { clerkUserId, analysisId },
    orderBy: { ordinal: "asc" },
  });
}

export async function getQuestion(clerkUserId: string, questionId: string) {
  return db.interviewQuestion.findFirst({ where: { clerkUserId, id: questionId } });
}

/**
 * Worked answers for a whole tab, keyed by question (F7.2).
 *
 * `sections` and `resumeHooks` are Json columns, so they are re-validated
 * through the same Zod schemas that admitted them. A row that no longer parses
 * — written by an older schema version, hand-edited in the dashboard — is
 * dropped rather than rendered half-formed. Under the light-testing policy
 * (§11) that round trip is what makes a Json column acceptable at all.
 */
export async function getAnswers(
  clerkUserId: string,
  analysisId: string,
): Promise<Map<string, StoredAnswer>> {
  const rows = await db.questionAnswer.findMany({ where: { clerkUserId, analysisId } });
  const out = new Map<string, StoredAnswer>();
  for (const row of rows) {
    const parsed = parseAnswerRow(row);
    if (parsed) out.set(row.questionId, parsed);
  }
  return out;
}

export interface StoredAnswer {
  headline: string;
  sections: AnswerSection[];
  resumeHooks: ResumeHook[];
  followUps: string[];
  keyConcepts: string[];
}

export function parseAnswerRow(row: {
  headline: string;
  sections: unknown;
  resumeHooks: unknown;
  followUps: string[];
  keyConcepts: string[];
}): StoredAnswer | null {
  const sections = StoredSectionsSchema.safeParse(row.sections);
  const resumeHooks = StoredHooksSchema.safeParse(row.resumeHooks);
  if (!sections.success || !resumeHooks.success) return null;
  return {
    headline: row.headline,
    sections: sections.data,
    resumeHooks: resumeHooks.data,
    followUps: row.followUps,
    keyConcepts: row.keyConcepts,
  };
}

export async function getProfileById(clerkUserId: string, profileId: string) {
  return db.masterProfile.findFirst({ where: { clerkUserId, id: profileId } });
}

/**
 * The curated catalog, shaped for the pure matcher.
 *
 * Two full table reads of seeded reference data, on a database in one region
 * and a user who may be nowhere near it. It carries no user data and changes
 * only when the catalog is re-seeded, so it is cached across requests rather
 * than re-fetched on every Learning tab and every worked answer. `pnpm
 * seed:catalog` should be followed by a deploy, which drops the cache.
 */
export const getCatalog = unstable_cache(fetchCatalog, ["course-catalog"], {
  revalidate: 3600,
  tags: ["catalog"],
});

async function fetchCatalog(): Promise<MatchableCourse[]> {
  const [rows, skillRows] = await Promise.all([
    db.course.findMany(),
    db.skill.findMany({ select: { id: true, name: true } }),
  ]);
  const nameById = new Map(skillRows.map((s) => [s.id, s.name]));
  return rows.map((c) => ({
    id: c.id,
    title: c.title,
    provider: c.provider,
    url: c.url,
    mark: c.mark,
    priceLabel: c.priceLabel,
    lengthLabel: c.lengthLabel,
    lengthMinutes: c.lengthMinutes,
    level: c.level,
    isFree: c.isFree,
    skillNames: c.skillIds.map((id) => nameById.get(id) ?? "").filter(Boolean),
  }));
}
