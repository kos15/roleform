import { describe, it } from "vitest";
/**
 * Renders the "Up next" card
 * over a fixed analysis, at a given section.
 */
import assert from "node:assert/strict";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JourneyCard } from "@/app/(app)/analysis/[id]/analysis-journey";
import type { SectionSlug } from "@/lib/domain/analysis-nav";

(globalThis as { React?: typeof React }).React = React;

const labels: Record<SectionSlug, string> = {
  resumes: "11",
  portfolio: "Not built",
  prep: "14",
  learning: "3 gaps",
  schedule: "Set a date",
  roadmap: "—",
  rapid: "3 drills",
  rounds: "Add one",
};
const has = (html: string, s: string) => assert.ok(html.includes(s), `missing "${s}"`);
const lacks = (html: string, s: string) => assert.ok(!html.includes(s), `unexpected "${s}"`);
const count = (html: string, s: string) => html.split(s).length - 1;

describe("JourneyCard", () => {
  const render = (current: SectionSlug | null, hidden: string[] = []) =>
    renderToStaticMarkup(createElement(JourneyCard, { analysisId: "a1", labels, hidden, current }));

  it("names the step and offers the next section with its count", () => {
    const html = render("resumes");
    has(html, "Step 1 of 8");
    has(html, 'href="/analysis/a1/portfolio"');
    has(html, "Up next · Not built");
    has(html, "Portfolio");
    lacks(html, "Back to");
  });

  it("offers the way back from a middle step", () => {
    has(render("learning"), "Back to Rapid prep");
  });

  it("closes the path at the last step with a new analysis and History", () => {
    const html = render("rounds");
    has(html, "That&rsquo;s the whole path".replace("&rsquo;", "’"));
    has(html, 'href="/analyze"');
    has(html, 'href="/history"');
  });

  it("renders nothing off the path", () => {
    assert.equal(render(null), "");
  });
});
