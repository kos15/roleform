import "server-only";
import { generatedAnswerSchema } from "../schemas/question-answer";
import { PROMPT_VERSIONS, SYSTEM } from "../system-prompts";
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
 * The Jev answer-claim checker reads it after that.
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
  checker: {
    run: (i, out, ctx) =>
      checkAnswerClaims(
        {
          question: i.question.text,
          evidence: i.evidenceBullets.map((b) => b.text),
          profileFacts: i.otherBullets.map((b) => b.text),
          isGap: i.question.type === "gap",
        },
        { text: [out.headline, ...out.sections.map((s) => s.body), ...out.resumeHooks.map((h) => h.useIt)].join("\n") },
        ctx,
      ),
    rejectMessage: "We couldn't draft this answer without overstating your experience. Try again.",
  },
});
