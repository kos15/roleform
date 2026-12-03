import { z } from "zod";

/**
 * Graded-answer contract (F34).
 *
 * A reading of one typed answer against a three-point rubric, in words. There
 * is no number anywhere in it (N4/N16) and nowhere to put a replacement claim:
 * `unbackedClaims` and `factCorrections[].claim` are quotes of the member's own
 * text, dropped by `dropUnquoted` when they are not word for word in it.
 *
 * Every property is required — OpenAI strict mode rejects a schema whose
 * `required` array omits a key in `properties`. Absence is a value ([]).
 */
export const AnswerGradeSchema = z.object({
  checkpoints: z
    .array(
      z.object({
        reading: z.string().min(3).max(200).describe("Where in the answer the point shows, or what is missing."),
        met: z.boolean().describe("True only when the answer observably does what the rubric point says."),
      }),
    )
    .length(3)
    .describe("One reading per rubric point, in the rubric's order."),
  hits: z.array(z.string().min(5).max(200)).max(4).describe("What the answer did well."),
  misses: z.array(z.string().min(5).max(200)).max(5).describe("What it left out or got wrong, as an action for the next attempt."),
  factCorrections: z
    .array(
      z.object({
        claim: z.string().min(3).max(240).describe("A wrong technical statement, quoted word for word from the answer."),
        correction: z.string().min(5).max(240).describe("The right fact from general knowledge, never a fact about the candidate."),
      }),
    )
    .max(3)
    .describe("Technical statements in the answer that are wrong."),
  unbackedClaims: z
    .array(z.string().min(3).max(240))
    .max(3)
    .describe("Statements about the candidate's own experience that no bullet shows, quoted word for word. Quote only."),
  followUp: z.string().min(10).max(240).describe("The hardest question the interviewer asks next, given this answer."),
  tip: z.string().min(10).max(240).describe("The one change that most improves the next attempt."),
});

export const StoredGradeSchema = AnswerGradeSchema.extend({
  rubric: z.array(z.string()).length(3),
  rubricSource: z.enum(["checkpoints", "frame"]),
});

export type AnswerGrade = z.infer<typeof AnswerGradeSchema>;
export type StoredGrade = z.infer<typeof StoredGradeSchema>;

/** The read guard for the Json column: a row that does not parse is not rendered. */
export function parseStoredGrade(value: unknown): StoredGrade | null {
  const r = StoredGradeSchema.safeParse(value);
  return r.success ? r.data : null;
}
