# Analysis navigation — sidebar and chip strip (Part A)

> Planned by `shikamaru`, 2026-12-03. Executed task by task by `kakashi`, reviewed by `neji`,
> committed by `jiraiya`. Part B (Practice mode + Grade me) has its own plan.

**Goal.** Every section of a ready analysis is one click away from any scroll position. Desktop
(≥1024px): a sticky left sidebar — compact score ring with its three bucket counts, then the sections
in four groups with their counts. Mobile (<1024px): a sticky strip of chips under the site header.
The tab-card bar, the phone dock and the desktop slide-in rail go; the global mobile tab bar comes
back inside analyses. The full `ResultsHeader` renders only at the top of Résumés. "Up next" stays
and follows the new order.

**Architecture.** `lib/domain/analysis-nav.ts` stays the only source of order — gains `portfolio`, a
`group` per section and `groupedSections()`; loses `dockSplit` and `short`. One new client file,
`app/(app)/analysis/[id]/section-nav.tsx`, renders one `<aside class="section-nav" data-tour="tabs">`
holding both the sidebar (hidden <1024px) and the chip strip (hidden ≥1024px), so the tour's "tabs"
step always has a visible anchor. The layout puts that aside and the page in a two-column grid
(`.analysis-shell`).

**Global constraints**
- §11: every behaviour change starts with a failing Vitest test mirroring the module; `pnpm test` and
  `pnpm typecheck` green before every commit.
- N4/§4: score never rendered without Strong match / Partial evidence / Not evidenced beside it; the
  string "ATS" never appears in the sidebar.
- N9/§9: tokens only (`--color-text`, `--color-bg`, `--color-bg-raised`, `--color-text-muted`,
  `--color-on-ink-muted`, `--color-line`, `--color-accent-500`, `--color-sage-500`, `--radius-pill`,
  `--radius-lg`). No hex, no ad-hoc shadow. Lucide with `className="lucide …"` (stroke 2.25). Global
  `:focus-visible` only.
- N16: roadmap stays `n/m`. No numbers in pitches (§5).
- F31: hidden slugs vanish from sidebar, chips and Up next; a group with no visible section loses its heading.
- §13: "Portfolio" (F28 `PortfolioSite`).
- §14: never broken between tasks — pieces built in Tasks 1–3, swapped in at Task 4.

**Verified, no task needed.** `parsing-screen.tsx:202` already `router.replace`s to
`/analysis/${id}/resumes`; `[id]/page.tsx` redirects a ready analysis to `/resumes`.

**Baseline.** Run `pnpm install` once, then `pnpm test` and `pnpm typecheck`; record any already-red
tests before starting.

---

## PENDING.md lines (add before Task 1's first failing test)

```
## Analysis navigation sidebar — `docs/superpowers/plans/2026-12-03-analysis-nav-sidebar.md`

- [ ] Task 1: Portfolio joins the journey; sections grouped Apply · Prepare · Close gaps · Track (`lib/domain/analysis-nav.ts`)
- [ ] Task 2: `coverageBuckets` — one bucketing shared by the score, the results header and the sidebar
- [ ] Task 3: section sidebar (≥1024px) and sticky chip strip (<1024px) — `section-nav.tsx`
- [ ] Task 4: layout swap — sidebar/chips in; tab cards, phone dock and desktop rail out; results header on Résumés only; global tab bar back inside analyses
- [ ] Task 5: specs F0/F4 and the tour's "tabs" step describe the sidebar
```

Strike as moot in the Task 4 commit (never delete), in "Analysis journey dock":
- the "Dock sheet lacks the Admin row …" line → `— 2026-12-03 (moot: dock removed, analysis-nav-sidebar Task 4)`
- the "Test the dock sheet's contents … `analysis-dock.test.tsx`" line → same suffix.
Stay open: journey dots hit area; sheet focus trap (MobileTabBar still has the sheet); "3 drills".

---

### Task 1: Portfolio joins the journey; sections grouped

**Files:** `lib/domain/analysis-nav.ts`, `app/(app)/analysis/[id]/section-icons.ts`,
`lib/db/queries/analysis.ts` (`getTabCounts`), `app/(app)/analysis/[id]/layout.tsx` (hidden list only),
tests `tests/domain/analysis-nav.test.ts`, `tests/app/analysis-journey.test.tsx` (fixtures/order only).

**Interfaces** (`lib/domain/analysis-nav.ts`):
```ts
export type SectionSlug = "resumes" | "portfolio" | "prep" | "rapid" | "learning" | "schedule" | "roadmap" | "rounds";
export type SectionGroup = "apply" | "prepare" | "gaps" | "track";
export interface SectionDef { slug: SectionSlug; group: SectionGroup; label: string; short: string; pitch: string }
export const ANALYSIS_GROUPS: readonly { key: SectionGroup; label: string }[];
export function groupedSections(hidden: readonly string[]): { key: SectionGroup; label: string; sections: SectionDef[] }[];
export interface SectionCounts { /* existing */ portfolioBuilt: boolean }
```
- Order: resumes(apply), portfolio(apply), prep(prepare), rapid(prepare), learning(gaps), schedule(gaps), roadmap(gaps), rounds(track).
- Portfolio: `{ slug: "portfolio", group: "apply", label: "Portfolio", short: "Portfolio", pitch: "The same evidence as a one-page website — copy a free prompt, or build it here once." }`
- `ANALYSIS_GROUPS` = Apply · Prepare · Close gaps · Track.
- `sectionCountLabels` gains `portfolio: counts.portfolioBuilt ? "Built" : "Not built"`.
- `sectionFromPath` returns `"portfolio"` for `/analysis/<id>/portfolio` (falls out of the find; update the comment).
- Keep `dockSplit` and `short` until Task 4.

**Steps**
1. Failing tests in `tests/domain/analysis-nav.test.ts`:
   ```ts
   expect(slugs([...ANALYSIS_SECTIONS])).toEqual(["resumes","portfolio","prep","rapid","learning","schedule","roadmap","rounds"]);
   it("puts every section in a group, groups contiguous", () =>
     expect(ANALYSIS_SECTIONS.map((s) => s.group)).toEqual(["apply","apply","prepare","prepare","gaps","gaps","gaps","track"]));
   it("names the groups", () =>
     expect(ANALYSIS_GROUPS.map((g) => g.label)).toEqual(["Apply","Prepare","Close gaps","Track"]));
   describe("groupedSections", () => {
     it("lists every group in order with its sections", () =>
       expect(groupedSections([]).map((g) => [g.key, slugs(g.sections)])).toEqual([
         ["apply", ["resumes","portfolio"]], ["prepare", ["prep","rapid"]],
         ["gaps", ["learning","schedule","roadmap"]], ["track", ["rounds"]]]));
     it("drops a group whose sections are all switched off (F31)", () =>
       expect(groupedSections(["rounds"]).map((g) => g.key)).toEqual(["apply","prepare","gaps"]));
     it("drops a single hidden section from its group", () =>
       expect(slugs(groupedSections(["portfolio"])[0].sections)).toEqual(["resumes"]));
   });
   // visibleSections(["roadmap","rapid"]) → ["resumes","portfolio","prep","learning","schedule","rounds"]
   // sectionFromPath(`/analysis/abc/portfolio`) → "portfolio"; remove portfolio from the null case
   // journeyStep("prep", []) → {index: 3, total: 8}, prev "portfolio", next "rapid"
   // journeyStep("learning", ["schedule","roadmap"]) → {index: 5, total: 6}, next "rounds"
   // dockSplit (temporary): "prep" → dock [resumes,portfolio,prep,rapid], more [learning,schedule,roadmap,rounds];
   //   "rounds" → dock [resumes,portfolio,prep,rounds], more [rapid,learning,schedule,roadmap];
   //   visibleSections(["schedule","roadmap","rapid","portfolio"]) → more []
   // sectionCountLabels fixture adds portfolioBuilt: false; expected adds portfolio: "Not built";
   it("says Built once the portfolio exists", () =>
     expect(sectionCountLabels({ ...counts, portfolioBuilt: true }, false).portfolio).toBe("Built"));
   ```
2. `tests/app/analysis-journey.test.tsx`: `labels` adds `portfolio: "Not built"`. JourneyCard from resumes:
   `"Step 1 of 8"`, `href="/analysis/a1/portfolio"`, `"Up next · Not built"`, `"Portfolio"`; from learning
   `"Back to Rapid prep"`. PhoneDock "prep": hrefs resumes, portfolio, prep, rapid; lacks rounds. "rounds":
   has rounds, lacks `/analysis/a1/rapid`. SectionRail hidden `["rapid"]` → 7 hrefs.
3. `pnpm vitest run tests/domain/analysis-nav.test.ts tests/app/analysis-journey.test.tsx` → FAIL.
4. Implement: `groupedSections` maps `ANALYSIS_GROUPS` → `{ ...g, sections: visibleSections(hidden).filter(s => s.group === g.key) }`, drops empty.
   `section-icons.ts`: `portfolio: Globe`. `getTabCounts` adds
   `db.portfolioSite.findUnique({ where: { clerkUserId }, select: { status: true } })` to its `Promise.all`,
   returns `portfolioBuilt: site?.status === "ready"` (per account). Layout hidden list adds `!features.portfolio && "portfolio"`.
5. PASS; `pnpm test`, `pnpm typecheck` green.
6. Commit `feat(analysis-nav): portfolio joins the journey, sections grouped`.

### Task 2: `coverageBuckets` shared

**Files:** `lib/domain/coverage.ts` (private `bucketise` → exported `coverageBuckets`; `scoreAnalysis`
calls it), `app/(app)/analysis/[id]/results-header.tsx` (replace inline filters), `tests/domain/coverage.test.ts`.

`export function coverageBuckets(requirements: DomainRequirement[], coverage: DomainCoverageItem[]): ScoreResult["buckets"]`

1. Failing test (existing `requirement`/`covered` helpers):
   ```ts
   it("buckets by coverage status, a requirement with no coverage row is absent", () => {
     const rs = [requirement("r1","required","a"), requirement("r2","preferred","b"), requirement("r3","implied","c"), requirement("r4","required","d")];
     const b = coverageBuckets(rs, [covered("r1","evidenced"), covered("r2","partial"), covered("r3","absent")]);
     expect(b.evidenced.map((r) => r.id)).toEqual(["r1"]);
     expect(b.partial.map((r) => r.id)).toEqual(["r2"]);
     expect(b.absent.map((r) => r.id)).toEqual(["r3","r4"]);
   });
   ```
2. FAIL → rename/export; ResultsHeader uses `coverageBuckets(requirements, coverage)`, keeps `byId`.
3. PASS, suite + typecheck green. Commit `refactor(coverage): one bucketing for the score, the header and the sidebar`.

### Task 3: section sidebar and chip strip (built, not mounted)

**Files:** create `app/(app)/analysis/[id]/section-nav.tsx` (`"use client"`), `app/globals.css` (new block
after the old `.section-rail` block), test `tests/app/section-nav.test.tsx`.

```ts
export interface CoverageSummary { score: number; evidenced: number; partial: number; absent: number }
interface NavProps { analysisId: string; labels: Record<SectionSlug, string>; hidden: string[] }
export function SectionNav(p: NavProps & { title: string; coverage: CoverageSummary }): JSX.Element
export function SectionSidebar(p: NavProps & { title: string; coverage: CoverageSummary; current: SectionSlug | null }): JSX.Element
export function SectionChipStrip(p: NavProps & { current: SectionSlug | null }): JSX.Element
```
- `SectionNav`: `usePathname() ?? ""`, `current = sectionFromPath(...)`, `useNavHeight()`; renders
  `<aside className="section-nav" data-tour="tabs">` with `<SectionSidebar/>` then `<SectionChipStrip/>`.
- `useNavHeight()` (private): `ResizeObserver` on `header.nav`, sets `--nav-h` on `document.documentElement`
  (`${Math.round(h)}px`), removes on unmount. No inline `top` → no SSR mismatch.
- `SectionSidebar` markup contract:
  - `<nav aria-label="This analysis" className="section-sidebar">`.
  - Score: SVG ring (viewBox 120, r 52, `scoreDash(score, 2πr)`, `role="img"`, `aria-label` =
    `` `${score.toFixed(0)} percent of this posting's requirements are evidenced by your profile` ``), text = rounded number.
  - Beside it a `<dl>`: "Strong match" (ink outline dot), "Partial evidence" (`--color-accent-500`),
    "Not evidenced" (`--color-sage-500`), each `<dd>{n}</dd>`. Caption "Requirement coverage".
  - Role title, one truncated line (`.section-sidebar-title`).
  - Per `groupedSections(hidden)` group: `<p className="eyebrow">{label}</p><ul>`; per section
    `<li><Link href={`/analysis/${id}/${slug}`} className="sidebar-item" aria-current={current === slug ? "page" : undefined}><ItemBody/></Link></li>`.
  - Foot: `/analyze` "New analysis" (`FilePlus2`), `/history` "History" (`History`) — `.sidebar-foot-link`.
- `ItemBody({ icon, label, count })` (child of Link, `useLinkStatus`):
  `<span className="sidebar-item-body" data-pending={pending ? "true" : undefined}>` icon, label, `<span className="sidebar-count">`.
- `SectionChipStrip`: `<nav aria-label="Analysis sections" className="section-strip" ref={stripRef}>`;
  per visible section `<Link className="strip-chip" aria-current=…>` with `.strip-chip-body` (pending),
  label (`s.label`), `<span className="strip-chip-count">`. Effect on `[current]`: find
  `[aria-current="page"]`; return if strip `offsetParent === null`; else
  `scrollIntoView({ inline: "nearest", block: "nearest", behavior: reduced ? "auto" : "smooth" })`.
- CSS (new class names only):
  - `.section-nav` <1024px: `position: sticky; top: var(--nav-h, 0px); z-index: 29; background: var(--color-bg); border-bottom: 1px solid var(--color-line)`;
    full bleed `margin-inline: calc(-1 * clamp(1.1rem,6vw,6rem)); padding: 10px clamp(1.1rem,6vw,6rem)` (= `<main>` padding).
    ≥1024px: `position: sticky; top: calc(var(--nav-h, 0px) + 1.5rem); align-self: start; max-height: calc(100vh - var(--nav-h, 0px) - 3rem); overflow-y: auto`, no border/background.
  - `.section-sidebar` hidden <1024px; `.section-strip` hidden ≥1024px; strip `display:flex; gap:8px; overflow-x:auto; overscroll-behavior-x:contain; scrollbar-width:none` + `::-webkit-scrollbar{display:none}`.
  - `.strip-chip`: pill, 1.5px `--color-line` border, min-height 40px, nowrap. Active: `background: var(--color-text); border-color: var(--color-text); color: var(--color-bg-raised)`; count `--color-on-ink-muted`.
  - `.sidebar-item`: flex row, min-height 42px, padding 0 14px, pill radius, ink text, no underline; hover `--color-bg-raised`; active ink fill, `--color-bg-raised` text, count `--color-on-ink-muted`. `.sidebar-count` `margin-left:auto`, muted, 0.8125rem.
  - `.analysis-shell` ≥1024px: `display:grid; grid-template-columns: 240px minmax(0,1fr); gap: clamp(2rem,3vw,3.5rem); align-items:start`.
  - Add `.sidebar-item-body[data-pending="true"], .strip-chip-body[data-pending="true"]` to the breathe rule and the reduced-motion `animation:none` list; transitions get reduced-motion `transition:none`.

**Steps**
1. Failing tests `tests/app/section-nav.test.tsx` (pattern of `analysis-journey.test.tsx`: `renderToStaticMarkup`,
   React shim, `has`/`lacks`/`count`). `vi.mock("next/navigation", () => ({ usePathname: () => "/analysis/a1/learning" }))`;
   if `useLinkStatus` throws, mock `next/link`'s `useLinkStatus: () => ({ pending: false })`.
   Fixtures: `labels = { resumes:"11", portfolio:"Not built", prep:"14", rapid:"3 drills", learning:"3 gaps", schedule:"Set a date", roadmap:"—", rounds:"Add one" }`,
   `coverage = { score: 72.4, evidenced: 7, partial: 3, absent: 2 }`.
   Sidebar (`render(current, hidden=[])` with title "Staff Engineer"):
   1. group labels present; `indexOf` of each `href="/analysis/a1/<slug>"` strictly increases in journey order.
   2. exactly one `aria-current="page"`, on learning.
   3. N4: has `>72<`, "Strong match", "Partial evidence", "Not evidenced", `>7<`, `>3<`, `>2<`, "Requirement coverage"; lacks "ATS".
   4. `render("prep", ["rounds","portfolio"])` lacks rounds, portfolio, `>Track<`; has `>Apply<`.
   5. has "3 gaps", "Not built", "Staff Engineer".
   6. has `href="/analyze"`, "New analysis", `href="/history"`.
   Chips: 7. 8 hrefs, "3 gaps", one `aria-current`. 8. hidden `["rapid"]` → 7 hrefs, lacks rapid.
   SectionNav: 9. `data-tour="tabs"`, both aria-labels, `aria-current` on learning.
2. FAIL (module missing) → implement + CSS → PASS, suite + typecheck green.
3. Commit `feat(analysis): section sidebar and sticky chip strip`.

### Task 4: layout swap

**Files:** `layout.tsx`, `resumes/page.tsx`, delete `analysis-tabs.tsx` and `analysis-dock.tsx`,
`app/globals.css`, `lib/domain/analysis-nav.ts` (remove `dockSplit`, `DOCK_SLOTS`, `short`; rewrite
header comment), `section-icons.ts` (comment), `tests/domain/analysis-nav.test.ts` (drop dockSplit
describe; "short ≤ 9" → label/pitch non-empty), `tests/app/analysis-journey.test.tsx` (drop PhoneDock
and SectionRail describes), new `tests/app/analysis-layout.test.ts`, `PENDING.md` moot strikes.

1. Failing test (`existsSync`, `sourceOf` from `tests/structure/files.ts`, `import * as nav`):
   ```ts
   it("removes the tab cards and the phone dock", () => {
     expect(existsSync(join(ROOT, "app/(app)/analysis/[id]/analysis-tabs.tsx"))).toBe(false);
     expect(existsSync(join(ROOT, "app/(app)/analysis/[id]/analysis-dock.tsx"))).toBe(false);
     expect("dockSplit" in nav).toBe(false);
   });
   it("gives the global tab bar back inside analyses", () => {
     const css = sourceOf("app/globals.css");
     for (const gone of ["analysis-dock", ".section-rail", ".tab-bar", ".section-chip"]) expect(css).not.toContain(gone);
   });
   it("renders the section nav from the layout and the results header on Résumés only", () => {
     const layout = sourceOf("app/(app)/analysis/[id]/layout.tsx");
     expect(layout).toContain("<SectionNav");
     expect(layout).not.toContain("ResultsHeader");
     expect(sourceOf("app/(app)/analysis/[id]/resumes/page.tsx")).toContain("<ResultsHeader");
   });
   ```
2. FAIL → implement:
   - layout: parallel reads minus `bulletTexts`; `const b = coverageBuckets(requirements, coverage)`;
     ```
     <div>
       <PromoMarquee />
       {generating ? <BackgroundRefresh /> : null}
       <div className="analysis-shell">
         <SectionNav analysisId={id} title={analysis.title ?? "This role"} labels={labels} hidden={hidden}
           coverage={{ score: Number(analysis.score ?? 0), evidenced: b.evidenced.length, partial: b.partial.length, absent: b.absent.length }} />
         <div className="min-w-0 pt-[clamp(1.5rem,3vw,0rem)] lg:pt-0">{children}<AnalysisJourney …/></div>
       </div>
     </div>
     ```
     Drop `ResultsHeader`, `AnalysisTabs`, `AnalysisDock`, `SheetAccount`, `Suspense`, `getBulletTexts`,
     `readStageState`, `elsewhere`. F4 comment: sidebar carries the score beside its buckets (N4); full header on Résumés.
   - resumes/page: `getRequirements`, `getCoverage` in the first `Promise.all`; after the status redirect,
     `getBulletTexts` for evidence ids and `readStageState`; render `<ResultsHeader …same props layout passed…/>`
     + separator above BOTH the zero-drafts `EmptyState` and the normal section.
   - globals.css: delete `.tab-bar*` (incl. the ≤640px block), `body:has(.analysis-dock)…`, `.section-rail*`,
     `.section-chip*`, `.analysis-dock`, and their entries in breathe / reduced-motion lists. Keep `.journey*`.
     Rewrite the section comment.
   - analysis-nav.ts: drop `dockSplit`, `DOCK_SLOTS`, `short`.
3. PASS, suite + typecheck green. Grep `dockSplit|AnalysisDock|AnalysisTabs|TabCounts|\.short\b|section-rail|tab-bar`
   in `app lib components tests` → only the new test's literals.
4. Look: 1280px sidebar sticky while scrolling, active pill moves; 900/390px strip sticky, active chip
   in view on Rounds, no vertical jump, global bottom bar present; header only on Résumés; tour "tabs"
   spotlights the nav; switching off rounds removes "Track".
5. Commit `feat(analysis): sidebar and chip strip replace the tab cards, dock and rail` (+ moot strikes).

### Task 5: specs and tour copy

**Files:** `docs/product/specs.md` (F0 phones paragraph; F4 tab-bar paragraph, "header and tab bar exist
only for a ready analysis", Journey list, Acceptance), `lib/content/tour.ts` (`tabs` step).
- F4: header + buckets at the top of Résumés only; sticky left sidebar ≥1024px (ring + three counts,
  N4; role title; four groups with counts; Portfolio "Built"/"Not built"; New analysis · History);
  <1024px sticky chip strip, active chip scrolled into view, global bottom bar stays; journey order
  resumes → portfolio → prep → rapid → learning → schedule → roadmap → rounds; F31 drops a section
  everywhere and an empty group's heading.
- F0: "the analysis sections are a sticky strip of chips under the header".
- Tour `tabs`: title "Every section, one click away", body "Résumés, your portfolio, interview prep,
  the learning plan and the rest — all drawn from the same match, so they can never disagree with each other."
- `pnpm test`, `pnpm typecheck` green. Commit `docs(specs): F0/F4 describe the analysis sidebar and chip strip`.

---

## Review focus for neji
1. Sticky sticks: `.analysis-shell` `align-items:start`; no overflow ancestor; sidebar scrolls on a 768px-tall laptop.
2. Chip `scrollIntoView` passes `block:"nearest"`, skips when hidden, honours reduced motion.
3. N4 on every surface; no "ATS"; counts from `coverageBuckets`.
4. Résumés header move: zero-drafts branch keeps the header; stage-state notices still render; duplicate
   requirement/coverage read on Résumés only.
5. F31 for portfolio; no orphaned CSS selectors; MobileTabBar inside analyses highlights "New".
