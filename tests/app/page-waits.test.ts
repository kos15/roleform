/**
 * Queries a page could send together must not queue behind each other. Every
 * read below takes one tick; the meter counts how many ticks came in a row.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as React from "react";
import { DbMeter } from "@/lib/shared/db-meter";

(globalThis as { React?: typeof React }).React = React;

const h = vi.hoisted(() => ({ meter: null as unknown as DbMeter }));
const read = <T>(value: T, ticks = 1) => async () => {
  for (let i = 0; i < ticks; i++) {
    const end = h.meter.start();
    await new Promise((r) => setTimeout(r, 4));
    end();
    await Promise.resolve();
  }
  return value;
};
const A = { id: "a", status: "ready", profileId: "p", stageState: {}, title: "FE", company: "Acme", score: 1, jdSource: "paste", createdAt: new Date(0), runningAt: null, queuedAt: null };
const resumeJson = { basics: { name: "A", location: {}, profiles: [] }, skills: [], work: [] };
const profile = { id: "p", resumeJson, yearsExperience: 1, skillCount: 1, updatedAt: new Date(0), sourceDocumentId: "d" };

vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: "u" }), currentUser: async () => null }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); }, notFound: () => { throw new Error("404"); } }));
vi.mock("@/lib/db", () => ({ db: { portfolioSite: { findUnique: read(null) }, jobListing: { findUnique: read(null) } } }));
vi.mock("@/lib/supabase/admin", () => ({}));
vi.mock("@/lib/services/features", () => ({
  requireFeaturePage: read(undefined), featureEnabled: read(false),
  featureStates: read({ portfolio: true, study: true, roadmap: true, rapid: true, rounds: true }),
}));
vi.mock("@/lib/services/promo/server", () => ({ promoBanners: read([]) }));
vi.mock("@/lib/services/auth", () => ({ checkJobSearchAllowance: read({ ok: true, value: {} }, 2) }));
vi.mock("@/lib/services/jobs/results", () => ({ latestSearchId: read("s"), loadResults: read(null) }));
vi.mock("@/lib/db/queries/analysis", () => ({
  getAnalysis: read(A), getRequirements: read([]), getCoverage: read([]), getTabCounts: read({}), getQuestions: read([]), getAnswers: read(new Map()),
  getDrafts: read([{ id: "d", changes: [], missing: [], templateId: "x", atsRating: "High" }]), getBulletTexts: read(new Map()), getProfileById: read(null),
  listAnalyses: read([{ id: "a", status: "ready", createdAt: new Date(0), queuedAt: null, score: null, title: "t", company: "c" }]),
}));
vi.mock("@/lib/db/queries/profile", () => ({
  getProfile: read(profile), hasProfile: read(true), getProfileWithDocument: read({ profile, document: null }, 2),
  getBullets: read([]), getEvidenceCounts: read(new Map()), getSuggestedSkills: read([]),
}));
vi.mock("@/lib/db/queries/tokens", () => ({ queuedRuns: read([]) }));
vi.mock("@/lib/db/queries/entitlement", () => ({ draftsPerRun: read(3) }));
vi.mock("@/lib/db/queries/jobs", () => ({ listSavedJobs: read([]) }));
vi.mock("@/lib/db/queries/roadmap", () => ({ getRoadmap: read(null) }));
vi.mock("@/lib/db/queries/study", () => ({ getStudyContext: read({ topics: [] }), getStudyTabCount: read("—") }));
vi.mock("@/lib/db/queries/rounds", () => ({ getRounds: read([]), getDevices: read([]), getNotifyPrefs: read(null), getUpcomingRounds: read([]) }));
vi.mock("@/lib/db/queries/problems", () => ({
  getLibraryState: read({ status: {}, bookmarked: [], activity: [] }), getProblemState: read({ bookmarked: false, notes: "", submissions: [] }),
}));

const params = Promise.resolve({ id: "a", slug: "two-sum", lesson: "halving" });
const searchParams = Promise.resolve({});
/** The page component's own reads, in rows waited for in a row. */
const PAGES: [string, () => Promise<{ default: (p: never) => unknown }>, number][] = [
  ["/analyze", () => import("@/app/(app)/analyze/page"), 2],
  ["/history", () => import("@/app/(app)/history/page"), 1],
  ["/jobs", () => import("@/app/(app)/jobs/page"), 3],
  ["/profile", () => import("@/app/(app)/profile/page"), 3],
  ["/practice", () => import("@/app/(app)/practice/page"), 1],
  ["/practice/[slug]", () => import("@/app/(app)/practice/[slug]/page"), 1],
  ["/practice/complexity", () => import("@/app/(app)/practice/complexity/page"), 1],
  ["/practice/complexity/[lesson]", () => import("@/app/(app)/practice/complexity/[lesson]/page"), 1],
  ["analysis layout", () => import("@/app/(app)/analysis/[id]/layout"), 1],
  ["resumes", () => import("@/app/(app)/analysis/[id]/resumes/page"), 2],
  ["roadmap", () => import("@/app/(app)/analysis/[id]/roadmap/page"), 1],
  ["rounds", () => import("@/app/(app)/analysis/[id]/rounds/page"), 1],
  ["schedule", () => import("@/app/(app)/analysis/[id]/schedule/page"), 1],
  ["portfolio", () => import("@/app/(app)/analysis/[id]/portfolio/page"), 1],
  ["rapid layout", () => import("@/app/(app)/analysis/[id]/rapid/layout"), 1],
];

describe("waits in a row", () => {
  beforeEach(() => { h.meter = new DbMeter(); });
  it.each(PAGES)("%s", async (_name, load, most) => {
    const page = (await load()).default;
    h.meter = new DbMeter();
    await page({ params, searchParams, children: null } as never);
    expect(h.meter.summary().waits).toBeGreaterThan(0);
    expect(h.meter.summary().waits).toBeLessThanOrEqual(most);
  }, 30_000);
});
