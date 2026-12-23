import type { GrowthClass } from "@/lib/domain/complexity";

/**
 * F36 — which lesson teaches a growth class. Kept apart from the lessons so
 * the visualiser can link to one without loading them.
 */
const LESSON: Record<GrowthClass, string> = {
  "1": "constant",
  "log n": "halving",
  "sqrt n": "reading-limits",
  n: "big-o",
  "n log n": "merge-sort",
  "n^2": "nested-loops",
  "n^2 log n": "nested-loops",
  "n^3": "nested-loops",
  "2^n": "branching",
  "n!": "branching",
};

export const lessonFor = (cls: GrowthClass): string => LESSON[cls];
