import "server-only";
import { interviewQuestionsSchema, type GeneratedQuestion, type QuestionType } from "../schemas/interview-questions";
import { PROMPT_VERSIONS, SYSTEM } from "../system-prompts";
import type { DomainBullet, DomainRequirement } from "@/lib/domain/types";
import { scriptsCandidateClaim } from "@/lib/domain/guardrails";
import { mixDistance, mixProblem } from "@/lib/domain/question-mix";
import { voiceProblems, type VoiceReason } from "@/lib/domain/question-voice";
import { defineAgent } from "./define";
import { refs } from "../prompts/refs";
import * as prompt from "../prompts/question-writer";

export interface QuestionWriterInput {
  jobTitle: string;
  company: string;
  seniority: string | null;
  mix: Record<QuestionType, number>;
  requirements: DomainRequirement[];
  bullets: DomainBullet[];
  absentRequirementIds: string[];
}

const VOICE: Record<VoiceReason, string> = {
  stock: "stock phrasing",
  stacked: "more than one question at once",
  long: "too long to say in one breath",
  opening: "several open the same way",
};

type Draft = { questions: GeneratedQuestion[] };

const unevidenced = (v: Draft) =>
  v.questions.filter((q) => q.type !== "gap" && q.evidence.length === 0).length;

/**
 * QuestionWriter — the questions this posting invites (F7). The schema offers
 * only real refs; the mix, the evidence and the voice are asked for once more
 * (`prefer`), never failed on. The posting-derived part of the prompt comes first.
 */
export const questionWriter = defineAgent({
  name: "interview_questions",
  promptVersion: PROMPT_VERSIONS.generateQuestions,
  model: "writer",
  schema: (i: QuestionWriterInput) =>
    interviewQuestionsSchema({
      mix: i.mix,
      bulletRefs: refs("B", i.bullets.length),
      requirementRefs: refs("R", i.requirements.length),
    }),
  system: SYSTEM.generateQuestions,
  staticContext: prompt.staticContext,
  dynamicContext: prompt.dynamicContext,
  reasoningEffort: "low",
  maxOutputTokens: 12_000,
  retries: 1,
  inputGuards: ["pii", "protected"],
  // GR-4: "prep" scope — a question can honestly ask about a weakness.
  outputGuards: ["no_urls", "tone_prep"],
  verify: (value) => {
    const scripted = value.questions.filter((q) => [...q.checkpoints, q.redFlag].some(scriptsCandidateClaim));
    return scripted.length > 0
      ? `${scripted.length} question(s) have a checkpoint or red flag that talks about the candidate. Write both about the answer ("Names the trade-off"), never about the candidate's own experience.`
      : null;
  },
  prefer: (value, i) => {
    const problems: string[] = [];
    const counts = mixProblem(i.mix, value.questions.map((q) => q.type));
    if (counts) problems.push(counts);
    if (unevidenced(value) > 0) {
      problems.push("Every non-gap question needs at least one bullet ref in evidence.");
    }
    // One stiff question is not worth regenerating twelve. Reasons only, never the text.
    const voice = voiceProblems(value.questions.map((q) => q.question));
    if (voice.length >= 3) {
      const reasons = [...new Set(voice.map((v) => VOICE[v.reason]))].join(", ");
      problems.push(`${voice.length} questions read like a written exam (${reasons}). Say each one aloud and write that.`);
    }
    return problems.length > 0 ? problems.join(" ") : null;
  },
  // A question without evidence is dropped (N2), so that counts before the mix.
  worse: (rewrite, first, i) => {
    const lost = unevidenced(rewrite) - unevidenced(first);
    const distance = (v: Draft) => mixDistance(i.mix, v.questions.map((q) => q.type));
    return lost > 0 || (lost === 0 && distance(rewrite) > distance(first));
  },
});
