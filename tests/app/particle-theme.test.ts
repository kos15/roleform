import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, sourceOf } from "../structure/files";

/**
 * The Particle re-theme (Dec 2026): black-first, one Claude-orange spark,
 * Roboto with Caveat asides, dark by default with a light theme on request.
 */
describe("particle theme", () => {
  const css = sourceOf("app/globals.css");

  it("grounds the app in black with the Particle spark and hairline tokens", () => {
    expect(css).toContain("--color-bg: #000000");
    expect(css).toContain("--color-bg-raised: #0a0a0a");
    expect(css).toContain("--color-text: #ffffff");
    expect(css).toContain("--color-accent-500: #d97757");
    expect(css).toContain("--color-line: rgb(255 255 255 / 0.12)");
  });

  it("keeps a light theme behind data-theme, never the default", () => {
    expect(css).toMatch(/\[data-theme="light"\]\s*\{/);
    expect(css).toContain("--color-bg: #ffffff");
  });

  it("drops the marigold faces for Roboto and Caveat", () => {
    const layout = sourceOf("app/layout.tsx");
    expect(layout).toMatch(/import \{[^}]*Roboto[^}]*Caveat[^}]*\} from "next\/font\/google"/);
    expect(layout).not.toContain("Anton");
    expect(layout).not.toContain("Figtree");
    expect(css).toContain("--font-hand:");
  });

  it("renders dark first and lets a stored choice switch it before paint", () => {
    const layout = sourceOf("app/layout.tsx");
    expect(layout).toContain('data-theme="dark"');
    expect(layout).toContain("THEME_SCRIPT");
    expect(existsSync(join(ROOT, "components/theme-toggle.tsx"))).toBe(true);
  });

  it("puts the header links in a pill tab bar", () => {
    expect(sourceOf("components/nav-links.tsx")).toContain("ptabs");
    expect(css).toContain(".ptabs");
    expect(css).toContain(".ptab[aria-current=\"page\"]");
  });

  it("documents Particle as the design system", () => {
    const claude = sourceOf("CLAUDE.md");
    expect(claude).toContain("## 9. Design system — `particle`");
    expect(claude).not.toContain("Design system — `marigold`");
  });
});
