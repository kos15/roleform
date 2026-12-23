import { describe, expect, it, vi } from "vitest";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/actions/problems", () => ({
  runProblem: vi.fn(),
  submitProblem: vi.fn(),
  setProblemProgress: vi.fn(),
  openProblemSolution: vi.fn(),
}));

import { EDITOR_LANGUAGE } from "@/app/(app)/practice/[slug]/code-language";
import { ResultsPanel } from "@/app/(app)/practice/[slug]/results-panel";
import { Workbench } from "@/app/(app)/practice/[slug]/workbench";
import { PROBLEM_LANGUAGES } from "@/lib/domain/problems";
import { findProblem, problemCard } from "@/lib/drill/library";

(globalThis as { React?: typeof React }).React = React;

const render = (slug: string) => {
  const p = findProblem(slug)!;
  return renderToStaticMarkup(
    createElement(Workbench, {
      problem: {
        card: problemCard(p),
        statement: p.statement,
        constraints: p.constraints,
        examples: p.examples,
        hints: p.hints,
        starters: p.starters,
        caseCount: p.scripts.length,
        judge: p.judge,
      },
      saved: { bookmarked: false, notes: "", submissions: [] },
      next: null,
    }),
  );
};

describe("editor languages", () => {
  it.each(PROBLEM_LANGUAGES)("%s gets its own grammar", (l) => {
    expect(EDITOR_LANGUAGE[l].support().language.name).toBe(l);
  });
  it("indents two spaces for JavaScript and four for the rest", () => {
    expect(PROBLEM_LANGUAGES.map((l) => EDITOR_LANGUAGE[l].indent.length)).toEqual([2, 4, 4, 4]);
  });
});

describe("workbench head", () => {
  it("offers the four languages in a labelled select", () => {
    const select = /<select[^>]*aria-label="Language"[^>]*>(.*?)<\/select>/.exec(render("two-sum"));
    expect(select?.[1].match(/<option/g)).toHaveLength(4);
    expect(select?.[1]).toContain("C++");
  });
  it("shows no select where there is one language", () => {
    const html = render("debounce");
    expect(html).not.toContain("<select");
    expect(html).toContain("JavaScript");
  });
  it("names the reset button", () => {
    expect(render("two-sum")).toMatch(/<button[^>]*class="icon-btn"[^>]*aria-label="Reset to the starter code"/);
  });
});

describe("results", () => {
  it("says a run with an error didn't finish, keeping its line breaks", () => {
    const html = renderToStaticMarkup(
      createElement(ResultsPanel, {
        outcome: { kind: "submit", run: { results: [], passed: 0, total: 5, logs: [], error: "Line 1: a\nLine 2: b" } },
        failure: null,
        busy: null,
        sampleCount: 3,
        caseCount: 5,
        next: null,
      }),
    );
    expect(html).toContain("The tests didn&#x27;t run to the end");
    expect(html).toMatch(/whitespace-pre-wrap[^>]*>Line 1: a\nLine 2: b</);
  });
});
