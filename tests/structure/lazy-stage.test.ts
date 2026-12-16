/**
 * The stage trigger bills the member, so it must live in exactly one client
 * file: a server component would run on Link prefetch (hokage, 2026-12-15).
 */
import { describe, expect, it } from "vitest";
import { APP_SOURCES, importsOf, sourceOf } from "./files";

const TABS = ["app/(app)/analysis/[id]/learning/page.tsx", "app/(app)/analysis/[id]/prep/page.tsx"];
const live = () => APP_SOURCES().filter((f) => !f.startsWith("tests/"));

describe("lazy stage trigger", () => {
  it("the trigger is a client component", () => expect(sourceOf("components/lazy-stage.tsx")).toMatch(/^"use client";/));
  it("only the Prep and Learning tabs render it", () =>
    expect(live().filter((f) => importsOf(f).includes("@/components/lazy-stage")).sort()).toEqual(TABS));
  it("both tabs are server components", () => {
    for (const f of TABS) expect(sourceOf(f)).not.toMatch(/^"use client"/);
  });
  it("only the client trigger builds the stage URL", () =>
    expect(live().filter((f) => f !== "lib/domain/lazy-stages.ts" && /\blazyStageUrl\(/.test(sourceOf(f)))).toEqual(["components/lazy-stage.tsx"]));
  it("only the analyze route starts a stage", () =>
    expect(live().filter((f) => f !== "lib/services/pipeline/lazy-stages.ts" && /\brunLazyStage\(/.test(sourceOf(f)))).toEqual(["app/api/analyze/[id]/route.ts"]));
  it("nothing asks for ?resume=1 any more", () => expect(live().filter((f) => sourceOf(f).includes("resume=1"))).toEqual([]));
});

describe("the not-drawn card", () => {
  it("cannot trigger anything", () => {
    const src = sourceOf("components/stage-not-drawn.tsx");
    expect(src).not.toMatch(/^"use client"/);
    expect(src).not.toContain("fetch(");
  });
});
