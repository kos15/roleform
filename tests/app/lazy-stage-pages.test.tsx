import { beforeEach, describe, expect, it, vi } from "vitest";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  getAnalysis: vi.fn(),
  getLazyStageRows: vi.fn(),
  getStudyContext: vi.fn(),
  getRoadmap: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode }) => React.createElement("a", { href: p.href }, p.children) }));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: "user_1" }) }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/services/features", () => ({ requireFeaturePage: vi.fn() }));
vi.mock("@/lib/db/queries/analysis", () => ({ getAnalysis: m.getAnalysis, getLazyStageRows: m.getLazyStageRows }));
vi.mock("@/lib/db/queries/study", () => ({ getStudyContext: m.getStudyContext }));
vi.mock("@/lib/db/queries/roadmap", () => ({ getRoadmap: m.getRoadmap }));
vi.mock("@/lib/services/push/send", () => ({ pushConfigured: () => false }));
vi.mock("@/app/(app)/analysis/[id]/schedule/study-plan-client", () => ({ StudyPlanClient: () => null }));
vi.mock("@/app/(app)/analysis/[id]/roadmap/checklist", () => ({ Checklist: () => null }));
vi.mock("@/app/(app)/analysis/[id]/roadmap/build-button", () => ({ BuildButton: () => null }));
vi.mock("@/components/background-pending", () => ({ SectionPending: () => null }));

(globalThis as { React?: typeof React }).React = React;

import SchedulePage from "@/app/(app)/analysis/[id]/schedule/page";
import RoadmapTab from "@/app/(app)/analysis/[id]/roadmap/page";

const row = (o: object = {}) => ({
  id: "a1", status: "ready", runningAt: null, company: "Acme", title: "Eng",
  prepGeneratedAt: null, prepFailedAt: null, learningGeneratedAt: null, learningFailedAt: null, ...o,
});
const params = { params: Promise.resolve({ id: "a1" }) };
const html = async (page: (p: typeof params) => Promise<React.ReactNode>) => renderToStaticMarkup((await page(params)) as React.ReactElement);

beforeEach(() => {
  vi.clearAllMocks();
  m.getStudyContext.mockResolvedValue({ topics: [] });
  m.getRoadmap.mockResolvedValue(null);
  m.getLazyStageRows.mockResolvedValue({ questions: false, learningPlan: false });
});

describe("schedule page", () => {
  it("a Learning that never ran says to open it", async () => {
    m.getAnalysis.mockResolvedValue(row());
    const out = await html(SchedulePage as never);
    expect(out).toContain("Open Learning first");
    expect(out).toContain("drawn the first time you open it");
  });
  it("a Learning that failed says it didn't generate and to open the tab to try again", async () => {
    m.getAnalysis.mockResolvedValue(row({ learningFailedAt: new Date() }));
    const out = await html(SchedulePage as never);
    expect(out).toContain("didn&#x27;t generate");
    expect(out).toContain("try again");
    expect(out).not.toContain("drawn the first time you open it");
  });
  it("a plan row an old-code run wrote counts as generated: the honest empty state", async () => {
    m.getAnalysis.mockResolvedValue(row());
    m.getLazyStageRows.mockResolvedValue({ questions: false, learningPlan: true });
    expect(await html(SchedulePage as never)).toContain("Nothing to plan");
  });
});

describe("roadmap page", () => {
  it("rows from an old-code run settle both stages: the build button, not 'open first'", async () => {
    m.getAnalysis.mockResolvedValue(row());
    m.getLazyStageRows.mockResolvedValue({ questions: true, learningPlan: true });
    const out = await html(RoadmapTab as never);
    expect(out).toContain("A checklist for this posting");
  });
  it("an unopened pair still says open them first", async () => {
    m.getAnalysis.mockResolvedValue(row());
    expect(await html(RoadmapTab as never)).toContain("Open Interview prep and Learning first");
  });
});
