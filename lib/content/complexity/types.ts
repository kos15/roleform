import type { GrowthClass } from "@/lib/domain/complexity";
import type { ProblemSignature } from "@/lib/domain/problem-signature";

/** F36 — a lesson on time and space complexity. Plain data: the page measures the example by running it. */
export type FigureId =
  | "loop"
  | "crossing"
  | "jump"
  | "search"
  | "pairs"
  | "halving"
  | "merge"
  | "tree"
  | "stack"
  | "memo"
  | "doubling"
  | "limits";

export interface CheckQuestion {
  q: string;
  options: string[];
  answer: number;
  why: string;
}

export interface Lesson {
  slug: string;
  title: string;
  blurb: string;
  theory: string[];
  example: {
    signature: ProblemSignature;
    code: string;
    /** The sizes it is run at. The claim is only about these. */
    sizes: number[];
    input(n: number): unknown[];
    time: GrowthClass;
    space: GrowthClass;
    /** One per line of `code`, empty for a line that is only a brace. */
    notes: string[];
  };
  figure: FigureId;
  check: CheckQuestion[];
}
