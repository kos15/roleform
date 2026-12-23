import { parseTestCase, type CodeLanguage } from "@/lib/domain/drill";
import type { FunctionSignature } from "@/lib/domain/problem-signature";
import { BANK, type BankProblem } from "./bank";
import { BANK_EXTRAS } from "./bank-growth";
import { judgeCases, type Judge } from "./judge";
import { SHEET } from "./sheet";
import type { Growth, SheetProblem } from "./sheet/types";

/**
 * F36 — every problem that is judged by its signature: the twelve F26 ones and
 * the sheet, in one shape. The JavaScript set is not here; its tests are
 * scripts.
 */
export interface Judged extends Pick<SheetProblem, "slug" | "title" | "difficulty" | "topic" | "statement" | "constraints" | "examples" | "approach" | "optimalTime" | "optimalSpace"> {
  hints: string[];
  judge: Judge;
  growth: Growth;
  solutions: Record<CodeLanguage, string>;
}

function fromBank({ signature: s, tests, ...p }: BankProblem): Judged {
  const signature: FunctionSignature = { kind: "function", name: s.functionName, params: s.params, returns: s.returnType };
  const cases = judgeCases(signature, tests.flatMap((t) => parseTestCase(t, s) ?? []));
  return { ...p, ...BANK_EXTRAS[p.slug], judge: { signature, resultFrom: "return", match: "exact", cases } };
}

function fromSheet({ signature, resultFrom = "return", match = "exact", tests, ...p }: SheetProblem): Judged {
  return { ...p, judge: { signature, resultFrom, match, cases: judgeCases(signature, tests) } };
}

export const JUDGED: Judged[] = [...BANK.map(fromBank), ...SHEET.map(fromSheet)];

/** By slug, or a whole topic: "linked-lists" is "Linked lists". */
export function findJudged(name: string): Judged[] {
  const plain = (s: string) => s.toLowerCase().replace(/ and /g, " ").replace(/[^a-z]+/g, "-");
  return JUDGED.filter((p) => p.slug === name || plain(p.topic) === plain(name));
}
