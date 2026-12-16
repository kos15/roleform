import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as nav from "@/lib/domain/analysis-nav";
import { ROOT, sourceOf } from "../structure/files";

describe("analysis layout", () => {
  it("removes the tab cards and the phone dock", () => {
    expect(existsSync(join(ROOT, "app/(app)/analysis/[id]/analysis-tabs.tsx"))).toBe(false);
    expect(existsSync(join(ROOT, "app/(app)/analysis/[id]/analysis-dock.tsx"))).toBe(false);
    expect("dockSplit" in nav).toBe(false);
  });

  it("gives the global tab bar back inside analyses", () => {
    const css = sourceOf("app/globals.css");
    for (const gone of ["analysis-dock", ".section-rail", ".tab-bar", ".section-chip"]) {
      expect(css).not.toContain(gone);
    }
  });

  it("renders the section nav from the layout and the results header on Résumés only", () => {
    const layout = sourceOf("app/(app)/analysis/[id]/layout.tsx");
    expect(layout).toContain("<SectionNav");
    expect(layout).not.toContain("ResultsHeader");
    expect(sourceOf("app/(app)/analysis/[id]/resumes/page.tsx")).toContain("<ResultsHeader");
  });

  it("tells the nav which lazy stages were drawn", () => {
    expect(sourceOf("app/(app)/analysis/[id]/layout.tsx")).toContain("prepDrawn: analysis.prepGeneratedAt !== null");
  });
});
