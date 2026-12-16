import "server-only";
import { db } from "@/lib/db";
import type { JdAnalysis } from "@/lib/ai/schemas/jd-analysis";
import { JD_CACHE_TTL_MS, type JdCacheKey } from "@/lib/domain/jd-cache";
import type { Prisma } from "@/lib/generated/prisma/client";

/**
 * Shared posting cache I/O (F2). Best-effort: a cache that fails is a miss,
 * never an error for the member. Logs carry the error *name* only (N7).
 * Only `jdCacheHashesFor` throws — account deletion must fail loudly.
 */

function warn(op: "read" | "hit" | "write" | "owner", e: unknown): void {
  console.warn(`[jd-cache] ${op} failed: ${e instanceof Error ? e.name : "unknown"}`);
}

export async function readJdCache(key: JdCacheKey): Promise<{ id: string; result: unknown; createdAt: Date } | null> {
  try {
    return await db.jdCacheEntry.findUnique({
      where: { textHash_promptVersion_model: key },
      select: { id: true, result: true, createdAt: true },
    });
  } catch (e) {
    warn("read", e);
    return null;
  }
}

export async function recordJdCacheHit(id: string, now: Date): Promise<void> {
  try {
    await db.jdCacheEntry.update({ where: { id }, data: { hits: { increment: 1 }, lastHitAt: now } });
  } catch (e) {
    warn("hit", e);
  }
}

export async function writeJdCache(key: JdCacheKey, result: JdAnalysis, now: Date): Promise<void> {
  try {
    const json = result as unknown as Prisma.InputJsonValue;
    await db.jdCacheEntry.upsert({
      where: { textHash_promptVersion_model: key },
      create: { ...key, result: json, createdAt: now },
      update: { result: json, createdAt: now },
    });
  } catch (e) {
    warn("write", e);
  }
  // Retention is settled on write (no cron, N24): rows past the TTL are never read again.
  // Its own try, after the write: a failed sweep must not cost the member's entry.
  try {
    await db.jdCacheEntry.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - JD_CACHE_TTL_MS) } } });
  } catch (e) {
    warn("write", e);
  }
}

/**
 * Does the analysis this run belongs to still exist? Account deletion removes the member's cache rows
 * in one transaction; a run still in flight must not write one back after it. Unknown counts as gone.
 */
export async function jdCacheOwnerExists(clerkUserId: string, analysisId: string): Promise<boolean> {
  try {
    return (await db.analysis.count({ where: { id: analysisId, clerkUserId } })) > 0;
  } catch (e) {
    warn("owner", e);
    return false;
  }
}

/** The member's analyses' content hashes — the cache rows their postings produced. */
export async function jdCacheHashesFor(clerkUserId: string): Promise<string[]> {
  const rows = await db.analysis.findMany({ where: { clerkUserId }, select: { contentHash: true } });
  return rows.map((r) => r.contentHash);
}
