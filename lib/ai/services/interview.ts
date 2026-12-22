import "server-only";
import { runAgent } from "../agents/define";
import { questionWriter } from "../agents/question-writer";
import { refMap } from "../prompts/refs";
import type { InterviewQuestionOut } from "../schemas/interview-questions";
import { questionMix } from "@/lib/domain/question-mix";
import { assembleQuestions } from "@/lib/domain/questions";
import type { DomainBullet, DomainRequirement, Result } from "@/lib/domain/types";

/**
 * Interview questions (F7).
 *
 * The mix is decided here, the model writes to it, and `assembleQuestions` maps
 * its short refs back to ids. Anything still without evidence is dropped, not
 * coerced into type 'gap' — silently relabelling a question to slip it past the
 * N2 CHECK defeats the constraint.
 */
export async function generateQuestions(args: {
  clerkUserId: string;
  analysisId: string;
  jobTitle: string;
  company: string;
  seniority: string | null;
  requirements: DomainRequirement[];
  bullets: DomainBullet[];
  absentRequirementIds: string[];
}): Promise<Result<{ questions: InterviewQuestionOut[]; aiRunId: string }>> {
  const outcome = await runAgent(
    questionWriter,
    {
      jobTitle: args.jobTitle,
      company: args.company,
      seniority: args.seniority,
      mix: questionMix({ title: args.jobTitle, seniority: args.seniority, absentCount: args.absentRequirementIds.length }),
      requirements: args.requirements,
      bullets: args.bullets,
      absentRequirementIds: args.absentRequirementIds,
    },
    { clerkUserId: args.clerkUserId, analysisId: args.analysisId },
  );

  if (!outcome.ok) return outcome;

  const questions = assembleQuestions(outcome.value.value.questions, {
    bullets: refMap("B", args.bullets),
    requirements: refMap("R", args.requirements),
  });

  return { ok: true, value: { questions, aiRunId: outcome.value.aiRunId } };
}
