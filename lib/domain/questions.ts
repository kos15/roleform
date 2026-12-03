import type { InterviewQuestionOut } from "@/lib/ai/schemas/interview-questions";

/** The `interview_questions` rows for one run: pure, so the mapping is testable without a database. */
export function toQuestionRows(args: {
  clerkUserId: string;
  analysisId: string;
  questions: InterviewQuestionOut[];
  requirementIdByText: Map<string, string>;
}) {
  return args.questions.map((q, i) => ({
    clerkUserId: args.clerkUserId,
    analysisId: args.analysisId,
    ordinal: i,
    type: q.type,
    text: q.text,
    likely: q.likely,
    whyTheyAsk: q.whyTheyAsk,
    frame: q.frame,
    evidenceBulletIds: q.evidenceBulletIds,
    sourceRequirementId: args.requirementIdByText.get(q.sourceRequirementText) ?? null,
    checkpoints: q.checkpoints,
    followUps: q.followUps,
    redFlag: q.redFlag,
  }));
}
