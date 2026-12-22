/** Where the app runs, what is cached, and what is watched. See docs/product/specs.md, "Speed". */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, filesUnder, importsOf, sourceOf } from "./files";

describe("region", () => {
  it("runs functions beside the database: Supabase is in ap-southeast-2, so Vercel is syd1", () => {
    expect(existsSync(join(ROOT, "vercel.json"))).toBe(true);
    expect(JSON.parse(sourceOf("vercel.json")).regions).toEqual(["syd1"]);
  });
});

describe("public pages are cached at the edge", () => {
  // /status is live by definition.
  const pages = filesUnder("app/(marketing)").filter((f) => !f.includes("/status/"));
  it("none of them reads the session on the server, which would render it for every visitor", () => {
    for (const f of pages) {
      expect(importsOf(f).filter((s) => s === "@clerk/nextjs/server" || s === "next/headers"), f).toEqual([]);
      expect(sourceOf(f), f).not.toMatch(/\bsearchParams\b/);
      // <Show> in a Server Component reads the session too; it belongs in a client file.
      if (!/^\s*["']use client/.test(sourceOf(f))) expect(sourceOf(f), f).not.toContain("<Show");
    }
  });
  it("the pages that print a price or a promo re-render on their own as well as on an admin save", () => {
    for (const f of ["app/(marketing)/page.tsx", "app/(marketing)/pricing/page.tsx"]) {
      expect(sourceOf(f), f).toMatch(/export const revalidate = 300;/);
    }
  });
});

describe("one member's change", () => {
  it("does not empty the public cache for everyone", () => {
    for (const f of ["app/actions/account.ts", "app/actions/checkout.ts"]) {
      expect(sourceOf(f), f).not.toContain('revalidatePath("/", "layout")');
    }
  });
  it("crawlers are not sent through the signpost", () => expect(sourceOf("app/robots.ts")).toContain('"/open/"'));
});

describe("member parts of a cached page", () => {
  it("their action answers with data: markup from an action fails on a cached page", () => {
    expect(existsSync(join(ROOT, "app/actions/member.ts"))).toBe(true);
    expect(sourceOf("app/actions/member.ts")).not.toMatch(/ReactNode|(return|\()\s*<[A-Za-z]|\/>/);
  });
});

describe("observability", () => {
  it("measures real page loads, with ids and queries taken out of the address", () => {
    expect(sourceOf("app/layout.tsx")).toContain("<PageSpeed />");
    expect(sourceOf("components/page-speed.tsx")).toContain("scrubInsightsUrl");
  });
  it("every query goes through the meter", () => expect(sourceOf("lib/db/index.ts")).toContain("metered("));
});
