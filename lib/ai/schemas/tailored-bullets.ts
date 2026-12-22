import { z } from "zod";

/**
 * Tailoring contract.
 *
 * The call is scoped to ONE bullet and ONE target requirement (specs §10) —
 * never the full profile alongside the JD. That scoping is what measurably
 * stops experience from one role bleeding into another, and no prompt wording
 * substitutes for it.
 *
 * No bullet id in either direction: one call carries one bullet, so the server
 * sets the NOT NULL foreign key itself (N1) and a wrong id is unrepresentable.
 *
 * A single object, not `{ bullets: [...] }` (F24 prompt diet). The call
 * already asks for exactly one rewrite of exactly one bullet — a one-element
 * array and the sentence enforcing it ("return exactly one entry") were both
 * billed on every one of the ~25 tailoring calls a run makes, to express a
 * cardinality the schema itself can just not have. `rationale` is dropped
 * for the same reason from the other direction: nothing ever read it.
 */
export const TailoredBulletSchema = z.object({
  // Order matters: decide the transform, then write.
  transform: z
    .enum(["verbatim", "rephrase", "requantify", "omit"])
    .describe(
      "verbatim = unchanged; rephrase = same claim, their words; " +
        "requantify = reframed using a number already on the source bullet; " +
        "omit = not relevant to this posting, leave it out of this draft.",
    ),
  rewrittenText: z
    .string()
    // A runaway ceiling only.
    .max(600)
    .describe(
      "The same claim in the posting's vocabulary. No new numbers, tools, or seniority. " +
        'For "verbatim" and "omit", "".',
    ),
});

export type TailoredBulletOut = z.infer<typeof TailoredBulletSchema>;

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
