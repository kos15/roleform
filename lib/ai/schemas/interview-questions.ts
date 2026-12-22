import { z } from "zod";

/**
 * Interview question contract (F7, N2).
 *
 * The DB CHECK is the real guard: a non-gap question with empty evidence is
 * rejected by Postgres, and `assembleQuestions` drops one before it gets there.
 *
 * `frame` is scaffolding, not a script. For a gap question it coaches honest
 * positioning — what to lean on instead, what you're doing about it — and
 * never a credential the user cannot claim (CLAUDE.md §3).
 *
 * `system_design` is a first-class type rather than a flavour of `technical`.
 * The Prep tab surfaces the two separately, and a role that never designs a
 * system should honestly produce none of them: its count in the mix is zero
 * and the type is not offered.
 *
 * The schema is built per run. Bullets and requirements are named by short refs
 * (`B1`, `R1`) offered as enums, so an invented id is unrepresentable. No
 * `.describe()`: the system prompt's Fields list is the one home for these (PR-1).
 */

export const QUESTION_TYPES = ["technical", "system_design", "behavioral", "situational", "culture", "gap"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

const enumOf = (values: string[]) => z.enum((values.length ? values : ["none"]) as [string, ...string[]]);

const item = (type: z.ZodType<QuestionType>, requirement: z.ZodType<string>, evidence: z.ZodType<string[]>) =>
  z.object({
    type,
    requirement,
    evidence, // decide what it probes, then write it
    question: z.string().min(10).max(300),
    whyTheyAsk: z.string().min(10).max(240),
    frame: z.array(z.string().min(5).max(160)).length(3),
    checkpoints: z.array(z.string().min(5).max(140)).length(3),
    followUps: z.array(z.string().min(10).max(200)).length(2),
    redFlag: z.string().min(10).max(200), // DB CHECK: 10–240
  });

export function interviewQuestionsSchema(a: {
  mix: Record<QuestionType, number>;
  bulletRefs: string[];
  requirementRefs: string[];
}) {
  const types = QUESTION_TYPES.filter((t) => a.mix[t] > 0) as [QuestionType, ...QuestionType[]];
  return z.object({
    questions: z
      .array(item(z.enum(types), enumOf([...a.requirementRefs, "none"]), z.array(enumOf(a.bulletRefs))))
      .length(12),
  });
}

/** One question as the model writes it. */
export type GeneratedQuestion = z.infer<ReturnType<typeof item>>;

/** The server-assembled question: refs resolved, type order and `likely` set by us. */
export type InterviewQuestionOut = Omit<GeneratedQuestion, "question" | "evidence" | "requirement"> & {
  text: string;
  likely: boolean;
  evidenceBulletIds: string[];
  sourceRequirementId: string | null;
};
