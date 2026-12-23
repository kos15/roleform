import { describe, expect, it, vi } from "vitest";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LESSONS } from "@/lib/content/complexity/lessons";

(globalThis as { React?: typeof React }).React = React;

vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: "u" }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); }, notFound: () => { throw new Error("404"); } }));
vi.mock("@/lib/services/features", () => ({ requireFeaturePage: async () => undefined }));

const page = async (lesson: string) => {
  const { default: LessonPage } = await import("@/app/(app)/practice/complexity/[lesson]/page");
  return renderToStaticMarkup(await LessonPage({ params: Promise.resolve({ lesson }) }));
};

describe("lessons", () => {
  it("lists all twelve in order, with no progress", async () => {
    const { default: Index } = await import("@/app/(app)/practice/complexity/page");
    const html = renderToStaticMarkup((await Index()) as React.ReactElement);
    const at = LESSONS.map((l) => html.indexOf(`href="/practice/complexity/${l.slug}"`));
    expect(at.every((x) => x >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(html).not.toMatch(/of 12 read|\d%/);
  });

  it.each(LESSONS.map((l) => l.slug))("%s has theory, code, measurements, a figure and a check", async (slug) => {
    const html = await page(slug);
    const lesson = LESSONS.find((l) => l.slug === slug)!;
    expect(html).toContain(lesson.title);
    expect(html).toContain("on these inputs");
    expect(html).toMatch(/<table[\s\S]*Extra memory/);
    expect(html).toMatch(/<svg[^>]*role="img"/);
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Check yourself");
  });

  it("links the lessons either side and problems of the same class", async () => {
    const html = await page("nested-loops");
    expect(html).toContain('href="/practice/complexity/best-and-worst"');
    expect(html).toContain('href="/practice/complexity/halving"');
    const related = html.slice(html.indexOf("Practise this"));
    expect(related.match(/href="\/practice\/(?!complexity)[a-z0-9-]+"/g)?.length ?? 0).toBeLessThanOrEqual(4);
  });

  it("404s on a lesson that isn't there", async () => {
    await expect(page("nope")).rejects.toThrow("404");
  });
});
