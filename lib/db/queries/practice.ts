import "server-only";
import { db } from "@/lib/db";
import { parseStoredGrade, type StoredGrade } from "@/lib/ai/schemas/answer-grade";
import type { PracticeRating } from "@/lib/domain/practice";

/**
 * F34's read path for the practice screens. Every read is scoped by the
 * session's subject (RLS is the second lock). The typed answer is never
 * selected here (N7): the browser gets ratings, times and the stored grade,
 * and a member's own graded answer is read only by the Grill's own action.
 */

export interface PracticeState {
  notes: Map<string, { starred: boolean; notes: string }>;
  attempts: { id: string; questionId: string; rating: PracticeRating | null; createdAt: Date }[];
  recentGrades: { attemptId: string; questionId: string; gradedAt: Date; grade: StoredGrade }[];
}

const RECENT_GRADES = 10;

export async function getPracticeState(clerkUserId: string, analysisId: string): Promise<PracticeState> {
  const [practice, attempts, graded] = await Promise.all([
    db.questionPractice.findMany({
      where: { clerkUserId, analysisId },
      select: { questionId: true, starred: true, notes: true },
    }),
    db.practiceAttempt.findMany({
      where: { clerkUserId, analysisId },
      // createdAt then id: two attempts in the same millisecond still resolve the same way every read.
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, questionId: true, rating: true, createdAt: true },
    }),
    db.practiceAttempt.findMany({
      where: { clerkUserId, analysisId, gradedAt: { not: null } },
      orderBy: { gradedAt: "desc" },
      take: RECENT_GRADES,
      select: { id: true, questionId: true, gradedAt: true, grade: true },
    }),
  ]);

  const recentGrades: PracticeState["recentGrades"] = [];
  for (const g of graded) {
    const grade = parseStoredGrade(g.grade);
    // A grade that no longer parses is not rendered, never half-shown.
    if (grade && g.gradedAt) {
      recentGrades.push({ attemptId: g.id, questionId: g.questionId, gradedAt: g.gradedAt, grade });
    }
  }

  return {
    notes: new Map(practice.map((p) => [p.questionId, { starred: p.starred, notes: p.notes }])),
    attempts,
    recentGrades,
  };
}
