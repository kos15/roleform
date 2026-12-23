import { describe, expect, it } from "vitest";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProblemList } from "@/app/(app)/practice/problem-list";
import { DesktopNote } from "@/app/(app)/practice/desktop-note";
import { DEFAULT_PROBLEM_FILTER, filterProblems } from "@/lib/domain/problems";
import { PROBLEMS, problemCard } from "@/lib/drill/library";
import { sourceOf } from "../structure/files";

(globalThis as { React?: typeof React }).React = React;

const none = { status: new Map(), bookmarked: new Set<string>() };
const render = (filter = {}) =>
  renderToStaticMarkup(
    createElement(ProblemList, {
      cards: PROBLEMS.map(problemCard),
      state: { status: { "two-sum": "solved", debounce: "attempted" }, bookmarked: ["curry"], activity: [] },
      initialFilter: { ...DEFAULT_PROBLEM_FILTER, ...filter },
    }),
  );

describe("practice list", () => {
  it("links every problem and says where the member stands in counts, never a percentage (N16)", () => {
    const html = render();
    for (const p of PROBLEMS) expect(html).toContain(`href="/practice/${p.slug}"`);
    expect(html).toContain(`1 of ${PROBLEMS.length} solved`);
    expect(html.replace(/style="[^"]*"/g, "")).not.toMatch(/\d%/);
  });
  it("opens already filtered", () => {
    const html = render({ q: "debounce" });
    expect(html).toContain(`1 of ${PROBLEMS.length} problems`);
    expect(html).not.toContain('href="/practice/two-sum"');
  });
  it("groups by topic, counting the whole topic whatever is filtered", () => {
    expect(render({ sort: "topic" })).toMatch(/Arrays<\/h2>[\s\S]*?\d+ of \d+ solved/);
    const { topic } = PROBLEMS.find((p) => p.slug === "two-sum")!;
    const total = PROBLEMS.filter((p) => p.topic === topic).length;
    const html = render({ sort: "topic", q: "two sum" });
    expect(html).toContain(`1 of ${total} solved`);
    expect(html.match(/<\/h2><p[^>]*>\d+ of \d+ solved/g)).toHaveLength(
      new Set(filterProblems(PROBLEMS.map(problemCard), none, { ...DEFAULT_PROBLEM_FILTER, q: "two sum" }).map((c) => c.topic)).size,
    );
    expect(render()).not.toMatch(/<\/h2><p[^>]*>\d+ of \d+ solved/);
  });
  it("offers the order by name, and leads to the complexity lessons", () => {
    const html = render();
    expect(html).toContain('<option value="topic">By topic</option>');
    expect(html).toContain('href="/practice/complexity"');
    expect(html).toContain("Learn to read what code costs, with figures you can move.");
  });
  it("says so when nothing matches", () => expect(render({ q: "zzz" })).toContain("Nothing matches"));
});

describe("desktop note", () => {
  it("is on the list at every width, and on a problem only where it stacks", () => {
    expect(renderToStaticMarkup(createElement(DesktopNote))).toContain("This works better in desktop mode.");
    expect(sourceOf("app/(app)/practice/page.tsx")).toMatch(/<DesktopNote className="(?![^"]*hidden)/);
    expect(sourceOf("app/(app)/practice/[slug]/page.tsx")).toMatch(/<DesktopNote className="[^"]*lg:hidden/);
  });
});

describe("navigation", () => {
  it("has a Practice tab in the header and a row in the phone sheet, both behind the switch", () => {
    const layout = sourceOf("app/(app)/layout.tsx");
    expect(layout).toContain('...(practice ? [{ href: "/practice", label: "Practice" }] : [])');
    expect(layout).toContain("...(practice ? [PRACTICE_SHEET_LINK] : [])");
    expect(layout.match(/featureEnabled\("problems"\)/g)).toHaveLength(2);
  });
});
