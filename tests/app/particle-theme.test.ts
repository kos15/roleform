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
  });

  const light = () => css.slice(css.indexOf(':root[data-theme="light"] {'), css.indexOf("}", css.indexOf(':root[data-theme="light"] {')));

  it("blends white and orange in light: a warm ground under white cards (Dec 2026)", () => {
    expect(light()).toContain("--color-bg: #fff8f3");
    expect(light()).toContain("--color-bg-raised: #ffffff");
    expect(light()).not.toContain("--color-bg: #ffffff");
  });

  it("sets the analysis side panel apart from the main column, with a wider gap", () => {
    expect(css).toMatch(/--color-panel:/);
    expect(light()).toMatch(/--color-panel: #fdebe0/);
    const desktop = css.slice(css.indexOf(".analysis-shell {"), css.indexOf(".section-sidebar { display: block; }"));
    expect(desktop).toContain("gap: clamp(2.75rem, 5vw, 5.5rem)");
    expect(desktop).toContain("background: var(--color-panel)");
    expect(desktop).toContain("border: 1px solid var(--color-panel-line)");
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
  it("opens a context rail as a third column only at 1440px and wider", () => {
    const at = css.indexOf("@media (min-width: 1440px)");
    expect(at).toBeGreaterThan(-1);
    const wide = css.slice(at, css.indexOf(".context-rail-end", at));
    expect(wide).toMatch(/grid-template-columns:\s*256px minmax\(0, 1fr\) 288px/);
    expect(wide).toContain(".context-rail { display: flex;");
    // The rail must not squeeze the section: the shell widens past the 1320px
    // page cap, up to 1560px, instead of carving the rail out of it.
    expect(wide).toMatch(/\.analysis-frame \{\s*margin-inline: calc\(50% - min\(780px, 50vw - 40px\)\);/);
    // The header widens with it, on analysis pages only, so its edges line up
    // with the side panel and the rail: content width min(1560px, 100vw - 80px).
    expect(wide).toMatch(/:root:has\(\.analysis-shell\) \.nav \{\s*max-width: min\(1640px, 100vw\);/);
    // Below 1440 the rail takes no space at all: pages look as they did.
    expect(css).toMatch(/\.context-rail \{[^}]*display: none;/);
  });
  it("caps the three coverage bucket cards and scrolls a long list inside them", () => {
    expect(css).toMatch(/\.bucket-list \{[^}]*max-height: 15rem;[^}]*overflow-y: auto;/);
    // Overflow clips at the padding edge; the focus ring reaches 4px out.
    expect(css).toMatch(/\.bucket-list \{[^}]*padding: 4px 8px 4px 4px;/);
    const header = sourceOf("app/(app)/analysis/[id]/coverage-bucket.tsx");
    expect(header).toContain('className="bucket-list');
  });
});
