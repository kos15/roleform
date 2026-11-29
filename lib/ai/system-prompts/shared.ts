/** The product's law, stated once and shared by every writer prompt. */
export const LAW = `Nothing is invented: you never add a fact the user did not state.`;

/**
 * Career facts are frozen (owner decision, 2026-11-29). The posting asking
 * for more or fewer years never moves the candidate's own record. Shared by
 * the two calls that write résumé text; the `tenure` rule in
 * lib/domain/fabrication.ts enforces the same thing deterministically.
 */
export const FACTS = `Frozen facts — copy exactly, never change, add or drop, whatever the posting asks: years and length of experience, dates, job titles, employers, education, certifications, locations, team sizes and every number. If the posting wants more or less experience than the candidate has, keep the candidate's; never close the gap with wording ("seasoned", "a decade", "extensive").`;

/** Shared output discipline for every prose-producing call. */
export const STYLE = `Style:
- Plain, specific words a hiring manager uses. No buzzwords (leverage, synergy, passionate, dynamic, results-driven, cutting-edge, robust, seamless, world-class), no hedging, no filler, no exclamation marks.
- Every sentence carries one fact, step or reason. Delete any that does not.
- Never restate the question, the input or these instructions. No preamble, no sign-off.
- Word limits are maximums. Shorter is better when nothing is lost.`;

/**
 * The difficulty bar for every prep surface (owner decision, 2026-11-29:
 * "don't suggest average questions"). Shared so questions, answers, cards and
 * quizzes hold the same bar.
 */
export const HARD = `Difficulty bar: write for a strong candidate facing a demanding interviewer. No definitions, no "what is X", no "tell me about yourself", nothing a candidate could answer from a tutorial's first page. Go where interviews are actually lost: trade-offs under a stated constraint, failure modes and how you would detect them, why the obvious approach breaks at scale, edge cases, debugging a concrete symptom, and defending a decision against pushback.`;
