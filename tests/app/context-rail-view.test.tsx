import { describe, expect, it, vi } from "vitest";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const nav = vi.hoisted(() => ({ path: "/analysis/a1/prep" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));
vi.mock("@/lib/db", () => ({ db: {} }));

import { ContextRailView } from "@/app/(app)/analysis/[id]/context-rail";
import type { RailData } from "@/lib/db/queries/context-rail";

(globalThis as { React?: typeof React }).React = React;

const data = (drawn: RailData["drawn"], failed: RailData["failed"] = { prep: false, learning: false }): RailData => ({
  roadmap: null,
  round: null,
  learning: null,
  planned: false,
  prep: null,
  rapid: null,
  resumes: null,
  drawn,
  failed,
});
const on = { roadmap: false, rounds: false, rapid: false };
const html = (path: string, d: RailData["drawn"], f?: RailData["failed"]) => {
  nav.path = path;
  return renderToStaticMarkup(createElement(ContextRailView, { data: data(d, f), analysisId: "a1", on, now: new Date() }));
};

describe("ContextRailView", () => {
  it("points an undrawn Prep at its tab and triggers nothing", () => {
    const out = html("/analysis/a1/prep", { prep: false, learning: false });
    expect(out).toContain('href="/analysis/a1/prep"');
    expect(out).toContain("Not drawn yet");
  });
  it("points an undrawn Learning at its tab", () => {
    expect(html("/analysis/a1/learning", { prep: false, learning: false })).toContain('href="/analysis/a1/learning"');
  });
  it("a drawn Learning with no course says so, not 'not drawn'", () => {
    const out = html("/analysis/a1/learning", { prep: true, learning: true });
    expect(out).toContain("No course in the plan for this posting.");
    expect(out).not.toContain("Not drawn yet");
  });
  it("a failed Prep says it didn't generate and points at the tab to try again", () => {
    const out = html("/analysis/a1/prep", { prep: false, learning: false }, { prep: true, learning: false });
    expect(out).toContain("didn&#x27;t generate");
    expect(out).toContain('href="/analysis/a1/prep"');
    expect(out).toContain("try again");
  });
  it("a failed Learning says so, and not 'not drawn yet'", () => {
    const out = html("/analysis/a1/learning", { prep: false, learning: false }, { prep: false, learning: true });
    expect(out).toContain("didn&#x27;t generate");
    expect(out).not.toContain("Not drawn yet");
  });
});
