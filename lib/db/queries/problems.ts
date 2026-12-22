import "server-only";
import { db } from "@/lib/db";
import { statusBySlug, type LibraryState, type ProblemLanguage, type ProblemState } from "@/lib/domain/problems";

/**
 * F35 — reads for the practice library. Every query is scoped by the session
 * subject (RLS is the second lock, §7). Solved, attempted and the streak are
 * derived from submissions on read, never stored.
 */

/** Enough days for any streak worth showing, without an unbounded read. */
const ACTIVITY_ROWS = 2_000;
const SHOWN_SUBMISSIONS = 20;

export async function getLibraryState(clerkUserId: string): Promise<LibraryState> {
  const [groups, saved, activity] = await Promise.all([
    db.problemSubmission.groupBy({ by: ["slug", "passed", "total"], where: { clerkUserId } }),
    db.problemProgress.findMany({ where: { clerkUserId, bookmarked: true }, select: { slug: true } }),
    db.problemSubmission.findMany({
      where: { clerkUserId },
      orderBy: { createdAt: "desc" },
      take: ACTIVITY_ROWS,
      select: { createdAt: true },
    }),
  ]);
  return {
    status: Object.fromEntries(statusBySlug(groups)),
    bookmarked: saved.map((s) => s.slug),
    activity: activity.map((a) => a.createdAt.toISOString()),
  };
}

export async function getProblemState(clerkUserId: string, slug: string): Promise<ProblemState> {
  const [progress, rows] = await Promise.all([
    db.problemProgress.findUnique({ where: { clerkUserId_slug: { clerkUserId, slug } } }),
    db.problemSubmission.findMany({
      where: { clerkUserId, slug },
      orderBy: { createdAt: "desc" },
      take: SHOWN_SUBMISSIONS,
    }),
  ]);
  return {
    bookmarked: progress?.bookmarked ?? false,
    notes: progress?.notes ?? "",
    submissions: rows.map((r) => ({
      id: r.id,
      language: r.language as ProblemLanguage,
      code: r.code,
      passed: r.passed,
      total: r.total,
      secondsUsed: r.secondsUsed,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}
