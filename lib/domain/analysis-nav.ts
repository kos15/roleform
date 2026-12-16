/**
 * The analysis journey. PURE — no I/O.
 *
 * One finished analysis opens onto several surfaces, and they are a path, not
 * a pile: tailor the résumé and its portfolio, rehearse the questions it
 * invites, close the gaps, fit the learning into the days you have, tick it
 * off, then track the rounds. This list is that path, in that order, and it is
 * the only one: the sidebar, the chip strip and the "Up next" card all read it,
 * so they can never disagree about what comes next.
 *
 * Pitches carry no number. How many drafts or questions a run produced is the
 * run's fact (§5 — `capResumes` varies per member), so counts are phrased from
 * rows by `sectionCountLabels`, never written into copy.
 */

export type SectionSlug = "resumes" | "portfolio" | "prep" | "rapid" | "learning" | "schedule" | "roadmap" | "rounds";

export type SectionGroup = "apply" | "prepare" | "gaps" | "track";

export interface SectionDef {
  slug: SectionSlug;
  group: SectionGroup;
  /** The section's name. */
  label: string;
  /** What opening it gets you, for the "Up next" card. */
  pitch: string;
}

export const ANALYSIS_GROUPS: readonly { key: SectionGroup; label: string }[] = [
  { key: "apply", label: "Apply" },
  { key: "prepare", label: "Prepare" },
  { key: "gaps", label: "Close gaps" },
  { key: "track", label: "Track" },
];

export const ANALYSIS_SECTIONS: readonly SectionDef[] = [
  { slug: "resumes", group: "apply", label: "Résumés", pitch: "Drafts retargeted at this posting from your own bullets — nothing invented." },
  { slug: "portfolio", group: "apply", label: "Portfolio", pitch: "The same evidence as a one-page website — copy a free prompt, or build it here once." },
  { slug: "prep", group: "prepare", label: "Interview prep", pitch: "The questions this posting invites, each with an answer framework and the bullets to pull from." },
  { slug: "rapid", group: "prepare", label: "Rapid prep", pitch: "Revision cards, a quick quiz and coding drills for the night before." },
  { slug: "learning", group: "gaps", label: "Learning", pitch: "What the posting asks that your profile can't evidence yet, and vetted courses that close it." },
  { slug: "schedule", group: "gaps", label: "Study plan", pitch: "Fit the learning into the days you have before the interview." },
  { slug: "roadmap", group: "gaps", label: "Roadmap", pitch: "Questions and courses compiled into one checklist you tick through." },
  { slug: "rounds", group: "track", label: "Rounds", pitch: "Log each interview round and get a reminder before it starts." },
];

/** F31: a switched-off surface leaves the journey entirely. */
export function visibleSections(hidden: readonly string[]): SectionDef[] {
  return ANALYSIS_SECTIONS.filter((s) => !hidden.includes(s.slug));
}

/** The sections in their groups, in order; a group with nothing visible is dropped (F31). */
export function groupedSections(
  hidden: readonly string[],
): { key: SectionGroup; label: string; sections: SectionDef[] }[] {
  const visible = visibleSections(hidden);
  return ANALYSIS_GROUPS.map((g) => ({ ...g, sections: visible.filter((s) => s.group === g.key) })).filter(
    (g) => g.sections.length > 0,
  );
}

/**
 * Which section a path is in. A preview is a résumé opened, and a rapid
 * sub-page is still rapid prep; anything else under the analysis (the run
 * screen) is not a step on the path.
 */
export function sectionFromPath(pathname: string, analysisId: string): SectionSlug | null {
  const base = `/analysis/${analysisId}/`;
  if (!pathname.startsWith(base)) return null;
  const first = pathname.slice(base.length).split("/")[0];
  if (first === "preview") return "resumes";
  return ANALYSIS_SECTIONS.find((s) => s.slug === first)?.slug ?? null;
}

export interface JourneyStep {
  /** 1-based, among visible sections. */
  index: number;
  total: number;
  prev: SectionDef | null;
  next: SectionDef | null;
}

export function journeyStep(current: SectionSlug | null, hidden: readonly string[]): JourneyStep | null {
  const sections = visibleSections(hidden);
  const at = sections.findIndex((s) => s.slug === current);
  if (at < 0) return null;
  return {
    index: at + 1,
    total: sections.length,
    prev: sections[at - 1] ?? null,
    next: sections[at + 1] ?? null,
  };
}

export interface SectionCounts {
  resumes: number;
  questions: number;
  gaps: number;
  /** null before a roadmap is built (F21) — reads "—", not "0 of 0". */
  roadmapProgress: { done: number; total: number } | null;
  /** F26: decks, rounds and challenges started — "3 drills" before any. */
  drills: number;
  /** F29: the next round still ahead, already phrased ("Thu 16 Oct"), or null. */
  nextRound: string | null;
  /** F30: "6 sessions", "2h short" or "Set a date" — already phrased. */
  study: string;
  /** F28: this account's portfolio build has finished. */
  portfolioBuilt: boolean;
  /** Prep / Learning are drawn on first open: has that happened (generated, rows or not)? */
  prepDrawn: boolean;
  learningDrawn: boolean;
}

/**
 * Each section's count, phrased. Rendered before a section is opened on
 * purpose: a surface that generated nothing is visible as empty from the bar.
 */
export function sectionCountLabels(counts: SectionCounts, generating: boolean): Record<SectionSlug, string> {
  // A zero before the stage was drawn would read as "generated nothing".
  const PENDING = "Preparing…";
  return {
    resumes: String(counts.resumes),
    portfolio: counts.portfolioBuilt ? "Built" : "Not built",
    // A stage nobody has opened is "—", not a zero that reads as "generated nothing".
    prep: counts.questions > 0 || counts.prepDrawn ? String(counts.questions) : generating ? PENDING : "—",
    learning:
      counts.gaps > 0 || counts.learningDrawn
        ? `${counts.gaps} gap${counts.gaps === 1 ? "" : "s"}`
        : generating
          ? PENDING
          : "—",
    schedule: counts.study,
    // N16: a count, never a percentage.
    roadmap: counts.roadmapProgress ? `${counts.roadmapProgress.done}/${counts.roadmapProgress.total}` : "—",
    rapid: counts.drills > 0 ? `${counts.drills} session${counts.drills === 1 ? "" : "s"}` : "3 drills",
    rounds: counts.nextRound ?? "Add one",
  };
}
