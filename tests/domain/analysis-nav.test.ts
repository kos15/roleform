/**
 * The analysis journey: one ordered list of sections that the tab cards, the
 * phone dock, the desktop rail and the "Up next" card all read.
 */
import { describe, expect, it } from "vitest";
import {
  ANALYSIS_GROUPS,
  ANALYSIS_SECTIONS,
  dockSplit,
  groupedSections,
  journeyStep,
  sectionCountLabels,
  sectionFromPath,
  visibleSections,
} from "@/lib/domain/analysis-nav";

const slugs = (s: { slug: string }[]) => s.map((x) => x.slug);

describe("ANALYSIS_SECTIONS", () => {
  it("runs in journey order: tailor, rehearse, learn, plan, track", () => {
    expect(slugs([...ANALYSIS_SECTIONS])).toEqual([
      "resumes",
      "portfolio",
      "prep",
      "rapid",
      "learning",
      "schedule",
      "roadmap",
      "rounds",
    ]);
  });

  it("puts every section in a group, groups contiguous", () =>
    expect(ANALYSIS_SECTIONS.map((s) => s.group)).toEqual([
      "apply",
      "apply",
      "prepare",
      "prepare",
      "gaps",
      "gaps",
      "gaps",
      "track",
    ]));

  it("names the groups", () => expect(ANALYSIS_GROUPS.map((g) => g.label)).toEqual(["Apply", "Prepare", "Close gaps", "Track"]));

  it("gives every section a label, a short label that fits a dock slot, and a pitch", () => {
    for (const s of ANALYSIS_SECTIONS) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.short.length).toBeLessThanOrEqual(9);
      expect(s.pitch.length).toBeGreaterThan(0);
    }
  });

  it("never writes a number into a pitch — counts come from the run (§5)", () => {
    for (const s of ANALYSIS_SECTIONS) expect(s.pitch).not.toMatch(/\d/);
  });
});

describe("groupedSections", () => {
  it("lists every group in order with its sections", () =>
    expect(groupedSections([]).map((g) => [g.key, slugs(g.sections)])).toEqual([
      ["apply", ["resumes", "portfolio"]],
      ["prepare", ["prep", "rapid"]],
      ["gaps", ["learning", "schedule", "roadmap"]],
      ["track", ["rounds"]],
    ]));
  it("drops a group whose sections are all switched off (F31)", () =>
    expect(groupedSections(["rounds"]).map((g) => g.key)).toEqual(["apply", "prepare", "gaps"]));
  it("drops a single hidden section from its group", () =>
    expect(slugs(groupedSections(["portfolio"])[0].sections)).toEqual(["resumes"]));
});

describe("visibleSections", () => {
  it("drops sections switched off site-wide (F31)", () => {
    expect(slugs(visibleSections(["roadmap", "rapid"]))).toEqual([
      "resumes",
      "portfolio",
      "prep",
      "learning",
      "schedule",
      "rounds",
    ]);
  });
});

describe("sectionFromPath", () => {
  const id = "abc";
  it("reads the section from its own path", () => {
    expect(sectionFromPath(`/analysis/${id}/prep`, id)).toBe("prep");
    expect(sectionFromPath(`/analysis/${id}/learning`, id)).toBe("learning");
  });
  it("treats a preview as the résumés section", () => {
    expect(sectionFromPath(`/analysis/${id}/preview/clean-slate`, id)).toBe("resumes");
  });
  it("treats a rapid sub-page as rapid", () => {
    expect(sectionFromPath(`/analysis/${id}/rapid/quiz`, id)).toBe("rapid");
  });
  it("reads the portfolio as its own section", () => {
    expect(sectionFromPath(`/analysis/${id}/portfolio`, id)).toBe("portfolio");
  });
  it("is null off the sections — the run screen, another analysis", () => {
    expect(sectionFromPath(`/analysis/${id}`, id)).toBeNull();
    expect(sectionFromPath(`/analysis/other/prep`, id)).toBeNull();
  });
});

describe("journeyStep", () => {
  it("numbers the step and names its neighbours", () => {
    const step = journeyStep("prep", []);
    expect(step).toMatchObject({ index: 3, total: 8 });
    expect(step?.prev?.slug).toBe("portfolio");
    expect(step?.next?.slug).toBe("rapid");
  });
  it("has no previous at the start and no next at the end", () => {
    expect(journeyStep("resumes", [])?.prev).toBeNull();
    expect(journeyStep("rounds", [])?.next).toBeNull();
  });
  it("skips hidden sections when counting and linking", () => {
    const step = journeyStep("learning", ["schedule", "roadmap"]);
    expect(step).toMatchObject({ index: 5, total: 6 });
    expect(step?.next?.slug).toBe("rounds");
  });
  it("is null for a hidden or unknown section", () => {
    expect(journeyStep("roadmap", ["roadmap"])).toBeNull();
    expect(journeyStep(null, [])).toBeNull();
  });
});

describe("dockSplit", () => {
  const all = visibleSections([]);
  it("puts the first four in the dock and the rest behind More", () => {
    const { dock, more } = dockSplit(all, "prep");
    expect(slugs(dock)).toEqual(["resumes", "portfolio", "prep", "rapid"]);
    expect(slugs(more)).toEqual(["learning", "schedule", "roadmap", "rounds"]);
  });
  it("swaps the current section into the last slot so where you are is always visible", () => {
    const { dock, more } = dockSplit(all, "rounds");
    expect(slugs(dock)).toEqual(["resumes", "portfolio", "prep", "rounds"]);
    expect(slugs(more)).toEqual(["rapid", "learning", "schedule", "roadmap"]);
  });
  it("leaves More empty when everything fits", () => {
    const few = visibleSections(["schedule", "roadmap", "rapid", "portfolio"]);
    expect(dockSplit(few, null).more).toEqual([]);
  });
});

describe("sectionCountLabels", () => {
  const counts = {
    resumes: 11,
    questions: 0,
    gaps: 1,
    roadmapProgress: null,
    drills: 0,
    nextRound: null,
    study: "Set a date",
    portfolioBuilt: false,
  };
  it("phrases each section's count", () => {
    expect(sectionCountLabels(counts, false)).toEqual({
      resumes: "11",
      portfolio: "Not built",
      prep: "0",
      learning: "1 gap",
      schedule: "Set a date",
      roadmap: "—",
      rapid: "3 drills",
      rounds: "Add one",
    });
  });
  it("says Built once the portfolio exists", () =>
    expect(sectionCountLabels({ ...counts, portfolioBuilt: true }, false).portfolio).toBe("Built"));
  it("says Preparing… rather than a zero while the stage still writes", () => {
    const labels = sectionCountLabels({ ...counts, gaps: 0 }, true);
    expect(labels.prep).toBe("Preparing…");
    expect(labels.learning).toBe("Preparing…");
  });
  it("reads roadmap progress as n/m, never a percentage (N16)", () => {
    expect(sectionCountLabels({ ...counts, roadmapProgress: { done: 3, total: 9 } }, false).roadmap).toBe("3/9");
  });
});
