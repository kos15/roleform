import { describe, it, vi } from "vitest";
/**
 * Renders the analysis sidebar (desktop), the chip strip (phone) and the
 * wrapper that holds both, over a fixed analysis at a given section.
 */
import assert from "node:assert/strict";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SectionChipStrip, SectionNav, SectionSidebar } from "@/app/(app)/analysis/[id]/section-nav";
import type { SectionSlug } from "@/lib/domain/analysis-nav";

vi.mock("next/navigation", () => ({ usePathname: () => "/analysis/a1/learning" }));

(globalThis as { React?: typeof React }).React = React;

const labels: Record<SectionSlug, string> = {
  resumes: "11",
  portfolio: "Not built",
  prep: "14",
  rapid: "3 drills",
  learning: "3 gaps",
  schedule: "Set a date",
  roadmap: "—",
  rounds: "Add one",
};
const coverage = { score: 72.4, evidenced: 7, partial: 3, absent: 2 };
const ORDER: SectionSlug[] = ["resumes", "portfolio", "prep", "rapid", "learning", "schedule", "roadmap", "rounds"];
const has = (html: string, s: string) => assert.ok(html.includes(s), `missing "${s}"`);
const lacks = (html: string, s: string) => assert.ok(!html.includes(s), `unexpected "${s}"`);
const count = (html: string, s: string) => html.split(s).length - 1;
const href = (slug: string) => `href="/analysis/a1/${slug}"`;

describe("SectionSidebar", () => {
  const render = (current: SectionSlug | null, hidden: string[] = []) =>
    renderToStaticMarkup(
      createElement(SectionSidebar, { analysisId: "a1", title: "Staff Engineer", labels, hidden, coverage, current }),
    );

  it("lists the groups and the sections in journey order", () => {
    const html = render("learning");
    for (const g of ["Apply", "Prepare", "Close gaps", "Track"]) has(html, `>${g}<`);
    const at = ORDER.map((s) => html.indexOf(href(s)));
    for (const i of at) assert.ok(i >= 0);
    for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1], `${ORDER[i]} out of order`);
  });

  it("marks exactly one section, where you are", () => {
    const html = render("learning");
    assert.equal(count(html, 'aria-current="page"'), 1);
    const anchor = html.match(/<a [^>]*href="\/analysis\/a1\/learning"[^>]*>/)?.[0] ?? "";
    has(anchor, 'aria-current="page"');
  });

  it("never shows the score without its three buckets (N4), and never says ATS", () => {
    const html = render("learning");
    has(html, ">72<");
    for (const s of ["Strong match", "Partial evidence", "Not evidenced", ">7<", ">3<", ">2<", "Requirement coverage"])
      has(html, s);
    lacks(html, "ATS");
  });

  it("drops switched-off sections and an emptied group (F31)", () => {
    const html = render("prep", ["rounds", "portfolio"]);
    lacks(html, href("rounds"));
    lacks(html, href("portfolio"));
    lacks(html, ">Track<");
    has(html, ">Apply<");
  });

  it("carries each section's count and the role title", () => {
    const html = render("learning");
    for (const s of ["3 gaps", "Not built", "Staff Engineer"]) has(html, s);
  });

  it("links out to a new analysis and to history", () => {
    const html = render("learning");
    for (const s of ['href="/analyze"', "New analysis", 'href="/history"']) has(html, s);
  });
});

describe("SectionChipStrip", () => {
  const render = (hidden: string[] = []) =>
    renderToStaticMarkup(createElement(SectionChipStrip, { analysisId: "a1", labels, hidden, current: "learning" }));

  it("has a chip per section with its count, marking where you are", () => {
    const html = render();
    assert.equal(count(html, 'class="strip-chip"'), 8);
    for (const s of ORDER) has(html, href(s));
    has(html, "3 gaps");
    assert.equal(count(html, 'aria-current="page"'), 1);
  });

  it("drops switched-off sections", () => {
    const html = render(["rapid"]);
    assert.equal(count(html, 'class="strip-chip"'), 7);
    lacks(html, href("rapid"));
  });
});

describe("SectionNav", () => {
  it("is the tour's tabs anchor and holds both navs", () => {
    const html = renderToStaticMarkup(
      createElement(SectionNav, { analysisId: "a1", title: "Staff Engineer", labels, hidden: [], coverage }),
    );
    has(html, 'data-tour="tabs"');
    has(html, 'aria-label="This analysis"');
    has(html, 'aria-label="Analysis sections"');
    assert.equal(count(html, 'aria-current="page"'), 2);
    assert.ok(html.indexOf('aria-label="This analysis"') < html.indexOf('aria-label="Analysis sections"'));
  });
});
