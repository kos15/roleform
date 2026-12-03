import "server-only";
import { runAgent } from "../agents/define";
import { answerGrader } from "../agents/answer-grader";
import type { StoredGrade } from "../schemas/answer-grade";
import { rankByOverlap } from "@/lib/domain/ordering";
import { checkpointsFor, dropUnquoted } from "@/lib/domain/practice";
import type { DomainBullet, Result } from "@/lib/domain/types";

/** The rest of the profile is trimmed to the bullets nearest the question and the answer. */
const MAX_OTHER_BULLETS = 30;

/**
 * Grades one typed answer (F34). The typed answer reaches the grader and
 * nothing else: the checker reads the coaching, and nothing here logs it (N7).
 * A quote the answer does not contain is dropped, never repaired.
 */
export async function gradeAnswer(args: {
  clerkUserId: string;
  analysisId: string;
  jobTitle: string;
  company: string;
  seniority: string | null;
  question: { type: string; text: string; whyTheyAsk: string; frame: string[]; checkpoints: string[]; redFlag: string | null };
  evidenceBullets: DomainBullet[];
  otherBullets: DomainBullet[];
  requirementText: string | null;
  answerText: string;
}): Promise<Result<{ grade: StoredGrade; aiRunId: string }>> {
  const rubric = checkpointsFor(args.question);
  const others = rankByOverlap(`${args.question.text} ${args.answerText}`, args.otherBullets, MAX_OTHER_BULLETS);

  const outcome = await runAgent(
    answerGrader,
    {
      jobTitle: args.jobTitle,
      company: args.company,
      seniority: args.seniority,
      question: {
        type: args.question.type,
        text: args.question.text,
        whyTheyAsk: args.question.whyTheyAsk,
        frame: args.question.frame,
        redFlag: args.question.redFlag,
      },
      rubric,
      requirementText: args.requirementText,
      evidenceBullets: args.evidenceBullets,
      otherBullets: others,
      answerText: args.answerText,
    },
    { clerkUserId: args.clerkUserId, analysisId: args.analysisId },
  );
  if (!outcome.ok) return outcome;

  const grade: StoredGrade = {
    ...dropUnquoted(outcome.value.value, args.answerText),
    rubric: rubric.points,
    rubricSource: rubric.source,
  };
  return { ok: true, value: { grade, aiRunId: outcome.value.aiRunId } };
}
