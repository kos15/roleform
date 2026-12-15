import { z } from "zod";

/**
 * Tailoring contract.
 *
 * Each call is scoped to ONE role's bullets (at most eight), each with its own
 * single target requirement (specs §10) — never the full profile alongside the
 * JD, never another role. That scoping is what measurably stops experience from
 * one role bleeding into another, and no prompt wording substitutes for it.
 *
 * `sourceBulletId` is an enum of the call's own ids, so an invented id cannot
 * parse and never reaches the NOT NULL foreign key (N1). `rationale` is not
 * asked for: nothing ever read it.
 */
const RewrittenText = z
  .string()
  .min(10)
  // A runaway ceiling only; long source bullets come back verbatim.
  .max(600)
  .describe(
    "The same claim in the posting's vocabulary. No new numbers, tools, or seniority. " +
      "If nothing should change, return the original text unchanged.",
  );

const TransformField = z
  .enum(["verbatim", "rephrase", "requantify", "omit"])
  .describe(
    "verbatim = unchanged; rephrase = same claim, their words; " +
      "requantify = reframed using a number already on the source bullet; " +
      "omit = not relevant to this posting, leave it out of this draft.",
  );

/**
 * One role's rewrite (`tailor_role`). Built from the call's own input: the ids
 * are an enum and the row count is exact, so a foreign id or a wrong count
 * cannot parse (N6). Each id once is checked by the agent's `verify`.
 */
export function roleTailorSchema(ids: readonly [string, ...string[]]) {
  return z.object({
    bullets: z
      .array(
        z.object({
          sourceBulletId: z.enum(ids).describe("One of the item ids you were given, exactly. Each id once."),
          rewrittenText: RewrittenText,
          transform: TransformField,
        }),
      )
      .length(ids.length),
  });
}
export type RoleTailorOut = z.infer<ReturnType<typeof roleTailorSchema>>;

/** The tailored summary line shown on the Resumes tab (F5). */
export const TailorSummarySchema = z.object({
  summary: z
    .string()
    .min(20)
    .max(240)
    .describe("One line stating what changed across all drafts. Plain, not promotional."),
  professionalSummary: z
    .string()
    .max(420)
    .describe(
      "A résumé summary assembled ONLY from claims already present in the bullets provided. " +
        "No new employers, tools, metrics or titles.",
    ),
});
