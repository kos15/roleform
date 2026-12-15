import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  jdCacheEntry: { findUnique: vi.fn(), update: vi.fn(), upsert: vi.fn() },
  analysis: { findMany: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db }));

import { jdCacheHashesFor, readJdCache, recordJdCacheHit, writeJdCache } from "@/lib/db/queries/jd-cache";
import type { JdAnalysis } from "@/lib/ai/schemas/jd-analysis";

const KEY = { textHash: "a".repeat(64), promptVersion: "analyze-jd@4", model: "gpt-6-luna" };
const NOW = new Date("2026-12-15T12:00:00Z");
const ANALYSIS: JdAnalysis = {
  meta: { company: "Acme", title: "Engineer", location: "", seniority: "senior", employmentType: "unstated", language: "en", isJobPosting: true },
  requirements: [
    { kind: "hard_skill", text: "Go in production", necessity: "required", skillName: "Go", mentionCount: 1, evidenceQuote: "5+ years of Go in production" },
  ],
  usedRegions: ["Requirements"],
};

describe("jd-cache queries", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("reads by the compound key", async () => {
    db.jdCacheEntry.findUnique.mockResolvedValue({ id: "e1", result: {}, createdAt: NOW });
    expect(await readJdCache(KEY)).toEqual({ id: "e1", result: {}, createdAt: NOW });
    expect(db.jdCacheEntry.findUnique).toHaveBeenCalledWith({
      where: { textHash_promptVersion_model: KEY },
      select: { id: true, result: true, createdAt: true },
    });
  });
  it("a failed read is a miss, logged by error name only", async () => {
    db.jdCacheEntry.findUnique.mockRejectedValue(Object.assign(new Error("secret posting text"), { name: "PrismaClientKnownRequestError" }));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await readJdCache(KEY)).toBeNull();
    expect(warn).toHaveBeenCalledWith("[jd-cache] read failed: PrismaClientKnownRequestError");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret");
    warn.mockRestore();
  });
  it("a hit bumps hits and last_hit_at", async () => {
    await recordJdCacheHit("e1", NOW);
    expect(db.jdCacheEntry.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { hits: { increment: 1 }, lastHitAt: NOW } });
  });
  it("a failed hit count does not throw", async () => {
    db.jdCacheEntry.update.mockRejectedValue(new Error("x"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(recordJdCacheHit("e1", NOW)).resolves.toBeUndefined();
    warn.mockRestore();
  });
  it("write upserts, overwriting result and written-at", async () => {
    await writeJdCache(KEY, ANALYSIS, NOW);
    expect(db.jdCacheEntry.upsert).toHaveBeenCalledWith({
      where: { textHash_promptVersion_model: KEY },
      create: { ...KEY, result: ANALYSIS, createdAt: NOW },
      update: { result: ANALYSIS, createdAt: NOW },
    });
  });
  it("a failed write does not throw", async () => {
    db.jdCacheEntry.upsert.mockRejectedValue(new Error("x"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(writeJdCache(KEY, ANALYSIS, NOW)).resolves.toBeUndefined();
    warn.mockRestore();
  });
  it("a member's hashes, scoped by subject", async () => {
    db.analysis.findMany.mockResolvedValue([{ contentHash: "b".repeat(64) }]);
    expect(await jdCacheHashesFor("user_1")).toEqual(["b".repeat(64)]);
    expect(db.analysis.findMany).toHaveBeenCalledWith({ where: { clerkUserId: "user_1" }, select: { contentHash: true } });
  });
});
