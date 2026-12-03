import "server-only";
import { AnswerGradeSchema } from "../schemas/answer-grade";
import { PROMPT_VERSIONS, SYSTEM } from "../system-prompts";
import type { DomainBullet } from "@/lib/domain/types";
import { defineAgent } from "./define";
import * as prompt from "../prompts/answer-grader";
import { checkAnswerClaims } from "../typesafe/answer-claims";

export interface AnswerGraderInput {
  jobTitle: string;
  company: string;
  seniority: string | null;
  question: { type: string; text: string; whyTheyAsk: string; frame: string[]; redFlag: string | null };
  rubric: { points: string[]; source: "checkpoints" | "frame" };
  requirementText: string | null;
  evidenceBullets: DomainBullet[];
  otherBullets: DomainBullet[];
  /** The member's typed answer. Sent to the grader only — never to a checker or a log (N7). */
  answerText: string;
}

/**
 * AnswerGrader — reads one typed answer against a three-point rubric (F34).
 * The Jev checker reads the coaching only (misses, corrections, tip), never the
 * typed answer. `no_verdict` skips the two fields that quote the member back.
 */
export const answerGrader = defineAgent({
  name: "answer_grade",
  promptVersion: PROMPT_VERSIONS.gradeAnswer,
  model: "writer-fast",
  schema: AnswerGradeSchema,
  system: SYSTEM.gradeAnswer,
  staticContext: prompt.staticContext,
  dynamicContext: prompt.dynamicContext,
  reasoningEffort: "low",
  maxOutputTokens: 3_500,
  retries: 1,
  inputGuards: ["pii", "injection_regex", "protected"],
  outputGuards: ["no_urls", "tone_prep", "no_verdict"],
  quotedFields: ["claim", "unbackedClaims"],
  checker: {
    run: (i, out, ctx) =>
      checkAnswerClaims(
        {
          question: i.question.text,
          evidence: i.evidenceBullets.map((b) => b.text),
          profileFacts: i.otherBullets.map((b) => b.text),
          isGap: i.question.type === "gap",
        },
        { text: [...out.misses, ...out.factCorrections.map((c) => c.correction), out.tip].join("\n") },
        ctx,
      ),
    rejectMessage: "We couldn't grade this without suggesting something your profile doesn't show. Try again.",
  },
});
