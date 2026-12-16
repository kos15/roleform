import { describe, it } from "vitest";
/**
 * The "show changes" marks on the preview paper.
 *
 * The paper is always white, whatever the app theme (export templates are
 * exempt from particle, CLAUDE.md §9). The added-word highlight used to read
 * a theme token, `--color-accent-200`, which the dark theme points at a
 * near-black ember — dark ink on a near-black mark on white paper, so every
 * change vanished in dark mode. The mark belongs to the paper, not the theme.
 */
import assert from "node:assert/strict";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ChangedBullet,
  CHANGE_MARK,
  PAPER_INK,
} from "@/app/(app)/analysis/[id]/preview/[templateId]/preview-surface";

(globalThis as { React?: typeof React }).React = React;

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("preview change marks", () => {
  const pair = {
    original: "Responsible for Python ETL jobs",
    rewritten: "Built Python data pipelines",
    transform: "rephrase",
  };
  const html = renderToStaticMarkup(
    createElement(ChangedBullet, { text: pair.rewritten, pair, showChanges: true }),
  );

  it("draws the added-word mark in a paper colour, never a theme token", () => {
    assert.ok(/<span[^>]*class="rf-change-add[^"]*"/.test(html), "no styled span for a changed bullet");
    assert.ok(!/<span[^>]*rf-change-add[^>]*var\(--color/.test(html), "mark still reads a theme token");
    assert.ok(html.toLowerCase().includes(CHANGE_MARK.toLowerCase()), "mark is not CHANGE_MARK");
  });

  it("keeps the ink readable on the mark (WCAG AA, 4.5:1)", () => {
    assert.ok(contrast(CHANGE_MARK, PAPER_INK) >= 4.5);
  });

  it("keeps the mark visibly distinct from the white paper", () => {
    assert.ok(contrast(CHANGE_MARK, "#ffffff") >= 1.25);
  });

  it("announces added words as text, not as a highlighted <mark>", () => {
    assert.ok(!html.includes("<mark"), "<mark> makes screen readers say 'highlighted'");
    assert.ok(/<span class="rf-change-sr sr-only">added: <\/span>/.test(html), "no visually-hidden 'added: '");
  });

  it("renders plain text when changes are hidden", () => {
    const off = renderToStaticMarkup(
      createElement(ChangedBullet, { text: pair.rewritten, pair, showChanges: false }),
    );
    assert.ok(!off.includes("<mark"));
  });
});
