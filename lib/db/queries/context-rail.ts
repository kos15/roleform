import "server-only";
import { db } from "@/lib/db";
import { getRoadmap } from "./roadmap";
import { StoredPicksSchema, StoredQuizSchema } from "@/lib/ai/schemas/drill";
import {
  bulletsUsed,
  nextLearningStep,
  nextRoadmapStep,
  nextUnanswered,
  weakTopics,
  type WeakTopic,
} from "@/lib/domain/context-rail";
import type { AtsRating } from "@/lib/domain/types";
import type { ReminderLead, RoundKind } from "@/lib/domain/reminders";


/**
 * Reads for the analysis context rail. Every query is scoped by the session
 * subject (RLS is the second lock, §7). Nothing here calls a model (N12/N13):
 * each block is a projection of rows the analysis already holds.
 */

/** The roadmap's key for a learning step (lib/domain/roadmap.ts): `learn-step-<stepId>`. */
const LEARN_STEP = "learn-step-";

export interface RailData {
  /** Null when no roadmap is built (or the surface is switched off). */
  roadmap: { done: number; total: number; next: { label: string; href: string | null } | null } | null;
  round: { label: string; kind: RoundKind; scheduledAt: Date; timeZone: string; leads: ReminderLead[] } | null;
  /** Null with `planned` false: no plan yet. Null with it true: every step ticked. */
  learning: { course: string; provider: string; length: string; skill: string; unlocks: string | null } | null;
  planned: boolean;
  prep: { answered: number; total: number; next: { id: string; text: string; gap: boolean; evidence: { id: string; text: string }[] } | null } | null;
  rapid: { rounds: number; weak: WeakTopic[] } | null;
  resumes: { ratings: Record<AtsRating, number>; used: number; total: number } | null;
  /** Prep and Learning are drawn on first open; false means "not drawn yet", not "empty". */
  drawn: { prep: boolean; learning: boolean };
  /** A stage that was tried and did not generate: "didn't generate", not "not drawn yet". Never true with `drawn`. */
  failed: { prep: boolean; learning: boolean };
}

export interface RailSwitches {
  roadmap: boolean;
  rounds: boolean;
  rapid: boolean;
}

export async function getRailData(
  clerkUserId: string,
  analysisId: string,
  on: RailSwitches,
): Promise<RailData> {
  const where = { clerkUserId, analysisId };
  const [roadmap, round, steps, questions, answers, quizzes, drafts, analysis, plan] = await Promise.all([
    getRoadmap(clerkUserId, analysisId),
    on.rounds
      ? db.interviewRound.findFirst({
          where: { ...where, status: "upcoming", scheduledAt: { gt: new Date() } },
          orderBy: { scheduledAt: "asc" },
          select: { label: true, kind: true, scheduledAt: true, timeZone: true, leads: true },
        })
      : null,
    db.learningStep.findMany({
      where: { clerkUserId, isPrimary: true, plan: { analysisId } },
      select: {
        id: true,
        ordinal: true,
        isPrimary: true,
        course: { select: { title: true, provider: true, lengthLabel: true } },
        gap: { select: { skill: { select: { name: true } } } },
        unlocksBullet: { select: { text: true } },
      },
    }),
    db.interviewQuestion.findMany({
      where,
      orderBy: { ordinal: "asc" },
      select: { id: true, text: true, type: true, likely: true, evidenceBulletIds: true },
    }),
    db.questionAnswer.findMany({ where, select: { questionId: true } }),
    on.rapid
      ? db.quizRound.findMany({
          where: { ...where, finishedAt: { not: null } },
          orderBy: { createdAt: "desc" },
          take: 10,
          select: { questions: true, picks: true },
        })
      : null,
    db.resumeDraft.findMany({
      where,
      select: { atsRating: true, tailoredBullets: { select: { sourceBulletId: true } } },
    }),
    db.analysis.findFirst({ where: { clerkUserId, id: analysisId }, select: { profileId: true, prepGeneratedAt: true, prepFailedAt: true, learningGeneratedAt: true, learningFailedAt: true } }),
    db.learningPlan.findFirst({ where, select: { id: true } }),
  ]);

  // Roadmap ticks are the user's own record (N15); a ticked learning step is
  // done, so the rail moves on to the next one.
  const ticked = new Set(
    (roadmap?.items ?? [])
      .filter((i) => i.doneAt !== null && i.key.startsWith(LEARN_STEP))
      .map((i) => i.key.slice(LEARN_STEP.length)),
  );
  const step = nextLearningStep(steps, ticked);

  const answered = new Set(answers.map((a) => a.questionId));
  const nextQ = nextUnanswered(questions, answered);
  const evidence = nextQ?.evidenceBulletIds.length
    ? await db.experienceBullet.findMany({
        where: { clerkUserId, id: { in: nextQ.evidenceBulletIds } },
        select: { id: true, text: true },
      })
    : [];
  const evidenceText = new Map(evidence.map((b) => [b.id, b.text]));

  // Live bullets only, on both sides of "n of m": a bullet retired since the
  // run is neither counted as used nor as available.
  const liveBullets = analysis
    ? await db.experienceBullet.findMany({
        where: { clerkUserId, profileId: analysis.profileId, retiredAt: null },
        select: { id: true },
      })
    : [];

  const ratings: Record<AtsRating, number> = { High: 0, Medium: 0, Low: 0 };
  for (const d of drafts) ratings[d.atsRating] += 1;

  const graded = (quizzes ?? []).flatMap((row) => {
    const items = StoredQuizSchema.safeParse(row.questions);
    const picks = StoredPicksSchema.safeParse(row.picks);
    if (!items.success || !picks.success) return [];
    return [items.data.map((q, i) => ({ topic: q.topic, answerIndex: q.answerIndex, pick: picks.data[i] ?? null }))];
  });

  // Drawn is the marker OR the rows: a run of the old code can write rows after the
  // backfill and never set a marker.
  const prepDrawn = analysis?.prepGeneratedAt != null || questions.length > 0;
  const learningDrawn = analysis?.learningGeneratedAt != null || plan !== null;

  return {
    drawn: { prep: prepDrawn, learning: learningDrawn },
    failed: { prep: !prepDrawn && analysis?.prepFailedAt != null, learning: !learningDrawn && analysis?.learningFailedAt != null },
    roadmap: on.roadmap && roadmap ? nextRoadmapStep(roadmap.items) : null,
    round: round ? { ...round, leads: round.leads as ReminderLead[] } : null,
    planned: steps.length > 0,
    learning: step
      ? {
          course: step.course.title,
          provider: step.course.provider,
          length: step.course.lengthLabel,
          skill: step.gap.skill.name,
          unlocks: step.unlocksBullet?.text ?? null,
        }
      : null,
    prep: questions.length
      ? {
          answered: questions.filter((q) => answered.has(q.id)).length,
          total: questions.length,
          next: nextQ
            ? {
                id: nextQ.id,
                text: nextQ.text,
                gap: nextQ.type === "gap",
                evidence: nextQ.evidenceBulletIds.flatMap((id) => {
                  const text = evidenceText.get(id);
                  return text ? [{ id, text }] : [];
                }),
              }
            : null,
        }
      : null,
    rapid: quizzes ? { rounds: graded.length, weak: weakTopics(graded) } : null,
    resumes: drafts.length
      ? { ratings, ...bulletsUsed(drafts.flatMap((d) => d.tailoredBullets.map((t) => t.sourceBulletId)), new Set(liveBullets.map((b) => b.id))) }
      : null,
  };
}
