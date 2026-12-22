/**
 * How many questions of each family a run asks for (F7). PURE.
 *
 * The mix is ours, not the model's: left to itself it may return eleven
 * technical questions. Always twelve.
 */
import type { QuestionType } from "@/lib/ai/schemas/interview-questions";

const ENGINEERING =
  /\b(?:engineer(?:s|ing)?|developers?|programmers?|architects?|sre|site reliability|dev(?:sec)?ops|ml ?ops|sde|swe|sdet|data scien(?:tist|ce)|machine learning|(?:full|front|back)[- ]?(?:stack|end)|(?:systems?|database) administrator|dba|tech(?:nical)? lead)\b/i;
const NOT_ENGINEERING =
  /\b(?:(?:pre-?)?sales (?:engineer|architect|developer)|sales development|business develop(?:er|ment)|developer (?:relations|advocate|advocacy|evangelist|marketing)|recruit(?:er|ers|ment)|(?:technical|engineering) recruiting|talent (?:acquisition|partner))\b/i;

export function isEngineeringTitle(title: string): boolean {
  // What follows the first comma or dash names the team or product, not the role.
  const role = title.split(/,| [-–—] /)[0];
  return ENGINEERING.test(title) && !NOT_ENGINEERING.test(role);
}

export function questionMix(a: {
  title: string;
  seniority: string | null;
  absentCount: number;
}): Record<QuestionType, number> {
  const base = !isEngineeringTitle(a.title)
    ? { technical: 3, system_design: 0, behavioral: 4, situational: 2, culture: 1 }
    : a.seniority === "intern"
      ? { technical: 4, system_design: 0, behavioral: 3, situational: 2, culture: 1 }
      : a.seniority === "junior"
        ? { technical: 4, system_design: 1, behavioral: 3, situational: 1, culture: 1 }
        : { technical: 3, system_design: 2, behavioral: 3, situational: 1, culture: 1 };
  // Two slots are reserved for gaps; an unused one goes to situational, then technical.
  const gap = Math.min(2, a.absentCount);
  const spare = 2 - gap;
  return {
    ...base,
    situational: base.situational + Math.min(1, spare),
    technical: base.technical + Math.max(0, spare - 1),
    gap,
  };
}

const ORDER: QuestionType[] = ["technical", "system_design", "behavioral", "situational", "culture", "gap"];

/** The mix as one sentence, zero counts left out. */
export function mixSentence(mix: Record<QuestionType, number>): string {
  const total = ORDER.reduce((n, t) => n + mix[t], 0);
  const parts = ORDER.filter((t) => mix[t] > 0).map((t) => `${mix[t]} ${t}`);
  return `Write exactly ${total} questions: ${parts.join(", ")}.`;
}

/** How far the types written are from the mix, summed over families. */
export function mixDistance(mix: Record<QuestionType, number>, types: readonly QuestionType[]): number {
  return ORDER.reduce((n, t) => n + Math.abs(types.filter((x) => x === t).length - mix[t]), 0);
}

/** The count sentence when the types written differ from the mix, else null. */
export function mixProblem(mix: Record<QuestionType, number>, types: readonly QuestionType[]): string | null {
  return mixDistance(mix, types) > 0 ? mixSentence(mix) : null;
}
