import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ analysis: { findFirst: vi.fn() } }));
vi.mock("@/lib/db", () => ({ db }));

import { stalledRun } from "@/lib/services/status/stalled";

const row = (jdRequirements: number, coverageItems: number, resumeDrafts: number) => ({
  id: "a1", company: "Acme", title: "Engineer", createdAt: new Date(),
  _count: { jdRequirements, coverageItems, resumeDrafts },
});

beforeEach(() => vi.clearAllMocks());

describe("stalledRun", () => {
  it("drafts missing resumes at rewriting", async () => {
    db.analysis.findFirst.mockResolvedValue(row(1, 1, 0));
    expect(await stalledRun("u")).toMatchObject({ resumesAt: "rewriting", stageIndex: 2, progressPct: 45 });
  });
  it("coverage missing resumes at matching", async () => {
    db.analysis.findFirst.mockResolvedValue(row(1, 0, 0));
    expect(await stalledRun("u")).toMatchObject({ resumesAt: "matching", stageIndex: 1, progressPct: 25 });
  });
  it("counts only the three run stages", async () => {
    db.analysis.findFirst.mockResolvedValue(row(1, 1, 0));
    await stalledRun("u");
    expect(db.analysis.findFirst.mock.calls[0][0].select._count.select).toEqual({
      jdRequirements: true, coverageItems: true, resumeDrafts: true,
    });
  });
});
