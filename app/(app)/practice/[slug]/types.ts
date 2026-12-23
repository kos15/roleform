import type { Judge } from "@/lib/drill/judge";
import type { ProblemCard, ProblemLanguage } from "@/lib/domain/problems";

/** What a problem page sends to the browser. The written answer is never part of it. */
export interface ProblemView {
  card: ProblemCard;
  statement: string;
  constraints: string[];
  examples: { input: string; output: string; explanation: string }[];
  hints: string[];
  starters: Partial<Record<ProblemLanguage, string>>;
  caseCount: number;
  /** Everything a browser language needs to be judged. Null on the JavaScript track. */
  judge: Judge | null;
}
