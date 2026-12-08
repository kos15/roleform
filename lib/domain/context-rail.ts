/**
 * The analysis context rail — the third column beside a section at wide
 * widths. Every block reads rows the analysis already holds: no model call
 * (N12/N13), and progress is a count, never a percentage (N4/N16).
 *
 * Pure selectors only; the reads live in lib/db/queries/context-rail.ts.
 */

export type RailTab = "resumes" | "prep" | "learning" | "rapid" | "roadmap" | "rounds";

const RAIL_TABS: readonly RailTab[] = ["resumes", "prep", "learning", "rapid", "roadmap", "rounds"];

/** Which section's block leads the rail, from the URL. `/analysis/:id` is Résumés. */
export function railTab(pathname: string): RailTab | null {
  const segment = pathname.split("/").filter(Boolean)[2];
  if (segment === undefined) return "resumes";
  return (RAIL_TABS as readonly string[]).includes(segment) ? (segment as RailTab) : null;
}

/** "n of m done" plus the first step the user has not ticked (N15: ticks are theirs). */
export function nextRoadmapStep<T extends { label: string; href: string | null; doneAt: Date | null }>(
  items: readonly T[],
): { done: number; total: number; next: { label: string; href: string | null } | null } {
  const done = items.filter((i) => i.doneAt !== null).length;
  const first = items.find((i) => i.doneAt === null);
  return { done, total: items.length, next: first ? { label: first.label, href: first.href } : null };
}

/** The earliest primary learning step, in solved plan order, not yet ticked on the roadmap. */
export function nextLearningStep<T extends { id: string; ordinal: number; isPrimary: boolean }>(
  steps: readonly T[],
  ticked: ReadonlySet<string>,
): T | null {
  return (
    steps
      .filter((s) => s.isPrimary && !ticked.has(s.id))
      .sort((a, b) => a.ordinal - b.ordinal)[0] ?? null
  );
}

/** The next question worth an answer: a likely one first, in list order. */
export function nextUnanswered<T extends { id: string; likely: boolean }>(
  questions: readonly T[],
  answered: ReadonlySet<string>,
): T | null {
  const open = questions.filter((q) => !answered.has(q.id));
  return open.find((q) => q.likely) ?? open[0] ?? null;
}

export interface WeakTopic {
  topic: string;
  missed: number;
  asked: number;
}

/**
 * Topics the user missed in finished quiz rounds, most misses first. A run-out
 * clock (pick null) is a miss. Topics with no misses are left out — the rail
 * points at work, it does not grade.
 */
export function weakTopics(
  rounds: readonly (readonly { topic: string; answerIndex: number; pick: number | null }[])[],
  limit = 3,
): WeakTopic[] {
  const byTopic = new Map<string, WeakTopic>();
  for (const round of rounds) {
    for (const q of round) {
      const t = byTopic.get(q.topic) ?? { topic: q.topic, missed: 0, asked: 0 };
      t.asked += 1;
      if (q.pick !== q.answerIndex) t.missed += 1;
      byTopic.set(q.topic, t);
    }
  }
  return [...byTopic.values()]
    .filter((t) => t.missed > 0)
    .sort((a, b) => b.missed - a.missed || a.topic.localeCompare(b.topic))
    .slice(0, limit);
}

/** How many of the profile's live bullets the drafts actually drew on (N1 provenance). */
export function bulletsUsed(
  sourceBulletIds: readonly string[],
  live: ReadonlySet<string>,
): { used: number; total: number } {
  return { used: new Set(sourceBulletIds.filter((id) => live.has(id))).size, total: live.size };
}
