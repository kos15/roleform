import "server-only";
import { generatedAnswerSchema } from "../schemas/question-answer";
import { PROMPT_VERSIONS, SYSTEM } from "../system-prompts";
import { claimsForCandidate } from "@/lib/domain/guardrails";
import type { DomainBullet } from "@/lib/domain/types";
import { defineAgent } from "./define";
import * as prompt from "../prompts/answer-writer";
import { refs } from "../prompts/refs";
import { checkAnswerClaims } from "../typesafe/answer-claims";

export interface AnswerWriterInput {
  jobTitle: string;
  company: string;
  seniority: string | null;
  question: { type: string; text: string; whyTheyAsk: string; frame: string[] };
  /** Bullets the question already cites — the answer may lean on these hardest. */
  evidenceBullets: DomainBullet[];
  /** The rest of the profile, already ranked and trimmed by the caller. */
  otherBullets: DomainBullet[];
  requirementText: string | null;
}

/**
 * AnswerWriter — a full worked answer for one question (F7.2). The structural
 * fabrication guard stays: only `resumeHooks` speak in the first person, and
 * every hook must cite a bullet ref it was shown — the schema offers no other.
 * `verify` rejects a first-person past claim in a section, so it holds even when
 * the Jev answer-claim checker, which reads it after that, is skipped.
 */
export const answerWriter = defineAgent({
  name: "question_answer",
  promptVersion: PROMPT_VERSIONS.answerQuestion,
  model: "writer-fast",
  schema: (i: AnswerWriterInput) => generatedAnswerSchema(refs("B", prompt.answerBullets(i).length)),
  system: SYSTEM.answerQuestion,
  staticContext: prompt.staticContext,
  dynamicContext: prompt.dynamicContext,
  reasoningEffort: "low",
  maxOutputTokens: 7_500,
  retries: 1,
  inputGuards: ["pii", "protected"],
  // GR-4: "prep" scope — a gap answer honestly naming what the candidate has
  // not done is the answer, not a deficiency claim.
  outputGuards: ["no_urls", "tone_prep"],
  // Names the place, never the text (N7).
  verify: (value) => {
    const section = value.sections.findIndex((s) => claimsForCandidate(s.heading) || claimsForCandidate(s.body));
    const place = claimsForCandidate(value.headline) ? "The headline" : section >= 0 ? `Section ${section + 1}` : null;
    return place
      ? `${place} states something the speaker already did. Write it as advice ("Name the change you made") or a plan ("I'd check the lag first"), and leave the candidate's own facts to resumeHooks.`
      : null;
  },
  checker: {
    run: (i, out, ctx) =>
      checkAnswerClaims(
        {
          question: i.question.text,
          evidence: i.evidenceBullets.map((b) => b.text),
          profileFacts: i.otherBullets.map((b) => b.text),
          isGap: i.question.type === "gap",
        },
        { text: [out.headline, ...out.sections.flatMap((s) => [s.heading, s.body]), ...out.resumeHooks.map((h) => h.useIt)].join("\n") },
        ctx,
      ),
    rejectMessage: "We couldn't draft this answer without overstating your experience. Try again.",
  },
});
