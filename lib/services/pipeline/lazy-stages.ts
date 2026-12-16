import "server-only";
import { db } from "@/lib/db";
import { generateQuestions } from "@/lib/ai/services/interview";
import { buildLearningPlan } from "@/lib/services/learning/build-plan";
import { scoreAnalysis } from "@/lib/domain/coverage";
import { hasLearningGaps } from "@/lib/domain/severity";
import { rankBullets } from "@/lib/domain/ordering";
import { toQuestionRows } from "@/lib/domain/questions";
import type { LazyStage } from "@/lib/domain/lazy-stages";
import type { DomainBullet, DomainCoverageItem, DomainRequirement } from "@/lib/domain/types";
import type { StoredResume } from "@/lib/ai/schemas/resume-json";
import type { Prisma } from "@/lib/generated/prisma/client";
import { getBullets, toDomainBullets } from "@/lib/db/queries/profile";
import { getCoverage, getProfileById, getRequirements } from "@/lib/db/queries/analysis";
import { RUN_LOCK_STALE_MS } from "./background";

/**
 * Prep (④) and Learning (⑤), drawn the first time their tab opens.
 *
 * The claim is `analyses.running_at`, taken with one atomic `updateMany`, so
 * the layout poller, `SectionPending` and the rebuild lock keep working
 * unchanged. Each generator is idempotent on rows and records its outcome in
 * the marker columns: a zero-gap posting writes no plan row, so rows alone
 * cannot say "settled".
 */
export type LazyStageResult = "generated" | "failed";
export type LazyStageStart = { outcome: "following" } | { outcome: "started"; done: Promise<LazyStageResult> };

/** Bullets get ranked, not just truncated (PR-5): interview.ts stays unaware of coverage. */
const MAX_QUESTION_BULLETS = 40;

interface Context {
  clerkUserId: string;
  analysisId: string;
  row: { title: string | null; company: string | null; seniority: string | null; prepGeneratedAt: Date | null; prepFailedAt: Date | null };
  requirements: DomainRequirement[];
  coverage: DomainCoverageItem[];
  bullets: DomainBullet[];
  absent: DomainRequirement[];
  profileSkillNames: string[];
}

export async function runLazyStage(args: {
  clerkUserId: string;
  analysisId: string;
  stage: LazyStage;
  retry?: boolean;
}): Promise<LazyStageStart> {
  const { clerkUserId, analysisId, stage } = args;
  const retry = args.retry === true;
  const now = new Date();
  const stale = { OR: [{ runningAt: null }, { runningAt: { lt: new Date(now.getTime() - RUN_LOCK_STALE_MS) } }] };

  // The claim: one statement, so two simultaneous opens cannot both win.
  let where: Prisma.AnalysisWhereInput;
  let data: Prisma.AnalysisUpdateManyMutationInput;
  if (stage === "prep") {
    where = { id: analysisId, clerkUserId, status: "ready", prepGeneratedAt: null, ...(retry ? {} : { prepFailedAt: null }), ...stale };
    data = retry ? { runningAt: now, prepFailedAt: null } : { runningAt: now };
  } else {
    where = { id: analysisId, clerkUserId, status: "ready", learningGeneratedAt: null, ...(retry ? {} : { learningFailedAt: null }), ...stale };
    data = retry ? { runningAt: now, learningFailedAt: null } : { runningAt: now };
  }
  const claim = await db.analysis.updateMany({ where, data });
  if (claim.count === 0) return { outcome: "following" };

  return { outcome: "started", done: settle(clerkUserId, analysisId, stage, now) };
}

/** Never rejects. */
async function settle(clerkUserId: string, analysisId: string, stage: LazyStage, claimedAt: Date): Promise<LazyStageResult> {
  let result: LazyStageResult = "failed";
  try {
    const ctx = await loadContext(clerkUserId, analysisId);
    if (stage === "prep") {
      result = await settlePrep(ctx);
    } else {
      // Learning binds to questions, so it draws prep first inside the same claim.
      if (ctx.row.prepGeneratedAt === null && ctx.row.prepFailedAt === null) await settlePrep(ctx);
      result = await settleLearning(ctx);
    }
  } catch (e) {
    logFailure(stage, e);
    try {
      await mark(clerkUserId, analysisId, stage, "failed");
    } catch (e2) {
      logFailure(stage, e2);
    }
  } finally {
    try {
      // Only the claim this run wrote: `after()` can outlive the stale window, and a
      // newer claim on the row is not ours to clear.
      await db.analysis.updateMany({ where: { id: analysisId, clerkUserId, runningAt: claimedAt }, data: { runningAt: null } });
    } catch (e) {
      logFailure(stage, e);
    }
  }
  return result;
}

async function loadContext(clerkUserId: string, analysisId: string): Promise<Context> {
  const row = await db.analysis.findFirst({ where: { id: analysisId, clerkUserId } });
  if (!row) throw new Error("analysis not found");
  const profile = await getProfileById(clerkUserId, row.profileId);
  if (!profile) throw new Error("profile not found");

  const resume = profile.resumeJson as unknown as StoredResume;
  const bullets = toDomainBullets(await getBullets(clerkUserId, profile.id));
  const requirements = await getRequirements(clerkUserId, analysisId);
  const coverage = await getCoverage(clerkUserId, analysisId);
  const scored = scoreAnalysis(requirements, coverage);
  return {
    clerkUserId,
    analysisId,
    row,
    requirements,
    coverage,
    bullets,
    absent: scored.buckets.absent,
    profileSkillNames: resume.skills.map((s) => s.name),
  };
}

/** Profile-skill ids come from this analysis's own requirement rows. */
async function loadSkillIdByName(clerkUserId: string, analysisId: string): Promise<Map<string, string>> {
  const rows = await db.jdRequirement.findMany({
    where: { clerkUserId, analysisId, skillId: { not: null } },
    select: { skill: { select: { id: true, name: true } } },
  });
  const skillIdByName = new Map<string, string>();
  for (const r of rows) if (r.skill) skillIdByName.set(r.skill.name, r.skill.id);
  return skillIdByName;
}

/**
 * Whether Learning would make its one model call: the same `learningGaps` that
 * `buildLearningPlan` reads, over the same rows. The route meters on this, so a
 * run is free exactly when it spends nothing (N12, N22).
 */
export async function learningHasGaps(clerkUserId: string, analysisId: string): Promise<boolean> {
  const ctx = await loadContext(clerkUserId, analysisId);
  return hasLearningGaps({
    requirements: ctx.requirements,
    coverage: ctx.coverage,
    bullets: ctx.bullets,
    profileSkillNames: ctx.profileSkillNames,
    jobTitle: ctx.row.title ?? "",
    skillIdByName: await loadSkillIdByName(clerkUserId, analysisId),
  });
}

async function mark(clerkUserId: string, analysisId: string, stage: LazyStage, outcome: LazyStageResult) {
  const at = new Date();
  let data: Prisma.AnalysisUpdateManyMutationInput;
  if (stage === "prep") {
    data = outcome === "generated" ? { prepGeneratedAt: at, prepFailedAt: null } : { prepFailedAt: at };
  } else {
    data = outcome === "generated" ? { learningGeneratedAt: at, learningFailedAt: null } : { learningFailedAt: at };
  }
  await db.analysis.updateMany({ where: { id: analysisId, clerkUserId }, data });
}

async function settlePrep(ctx: Context): Promise<LazyStageResult> {
  try {
    const existing = await db.interviewQuestion.count({ where: { clerkUserId: ctx.clerkUserId, analysisId: ctx.analysisId } });
    if (existing === 0) {
      const written = await writeQuestions(ctx);
      // Zero usable questions is a failure, not an empty tab.
      if (written === 0) throw new Error("no usable questions");
    }
    await mark(ctx.clerkUserId, ctx.analysisId, "prep", "generated");
    return "generated";
  } catch (e) {
    logFailure("prep", e);
    await mark(ctx.clerkUserId, ctx.analysisId, "prep", "failed");
    return "failed";
  }
}

async function settleLearning(ctx: Context): Promise<LazyStageResult> {
  try {
    const plan = await db.learningPlan.findFirst({
      where: { clerkUserId: ctx.clerkUserId, analysisId: ctx.analysisId },
      select: { id: true },
    });
    if (!plan) {
      const skillIdByName = await loadSkillIdByName(ctx.clerkUserId, ctx.analysisId);

      // The Learning Engine's one model call (N12). No budget here: the tab
      // re-plans against whatever budget the member picks, with no model.
      await buildLearningPlan({
        clerkUserId: ctx.clerkUserId,
        analysisId: ctx.analysisId,
        jobTitle: ctx.row.title ?? "",
        requirements: ctx.requirements,
        coverage: ctx.coverage,
        bullets: ctx.bullets,
        profileSkillNames: ctx.profileSkillNames,
        skillIdByName,
        budgetMin: null,
      });
    }
    await mark(ctx.clerkUserId, ctx.analysisId, "learning", "generated");
    return "generated";
  } catch (e) {
    logFailure("learning", e);
    await mark(ctx.clerkUserId, ctx.analysisId, "learning", "failed");
    return "failed";
  }
}

/** Rows written. Trimmed by relevance before the call, not by the model (PR-5, G15). */
async function writeQuestions(ctx: Context): Promise<number> {
  const rankedBullets = rankBullets(ctx.bullets, ctx.requirements, ctx.coverage)
    .slice(0, MAX_QUESTION_BULLETS)
    .map((r) => r.bullet);

  const result = await generateQuestions({
    clerkUserId: ctx.clerkUserId,
    analysisId: ctx.analysisId,
    jobTitle: ctx.row.title ?? "",
    company: ctx.row.company ?? "",
    seniority: ctx.row.seniority,
    requirements: ctx.requirements,
    bullets: rankedBullets,
    absentRequirements: ctx.absent,
  });
  if (!result.ok) throw new Error(result.error.code);

  const byText = new Map(ctx.requirements.map((r) => [r.text, r.id]));
  const rows = toQuestionRows({
    clerkUserId: ctx.clerkUserId,
    analysisId: ctx.analysisId,
    questions: result.value.questions,
    requirementIdByText: byText,
  });
  if (rows.length > 0) await db.interviewQuestion.createMany({ data: rows });
  return rows.length;
}

/** N7: the stage, the error name and the Prisma code only. Never content. */
function logFailure(stage: LazyStage, e: unknown) {
  const name = e instanceof Error ? e.name : "unknown";
  const code = e && typeof e === "object" && typeof (e as { code?: unknown }).code === "string" ? (e as { code: string }).code : null;
  console.error(`[lazy-stage] stage=${stage} error=${name}${code ? ` code=${code}` : ""}`);
}
