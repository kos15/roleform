import type { GeneratedQuestion, InterviewQuestionOut, QuestionType } from "@/lib/ai/schemas/interview-questions";

// One round-robin gives both rules: its first four are "the first of each family, topped up with seconds".
const LIKELY_ORDER: QuestionType[] = ["technical", "system_design", "behavioral", "situational", "gap", "culture"];

/** The model's flat list → the run's ordered questions: families interleaved, refs resolved, four likely. PURE. */
export function assembleQuestions(
  questions: GeneratedQuestion[],
  ids: { bullets: ReadonlyMap<string, string>; requirements: ReadonlyMap<string, string> },
): InterviewQuestionOut[] {
  const families = LIKELY_ORDER.map((type) => questions.filter((q) => q.type === type));
  const depth = Math.max(0, ...families.map((f) => f.length));
  const out: InterviewQuestionOut[] = [];
  for (let d = 0; d < depth; d++) {
    for (const family of families) {
      const q = family[d];
      if (!q) continue;
      const evidenceBulletIds = [...new Set(q.evidence.flatMap((r) => ids.bullets.get(r) ?? []))];
      // N2: drop, never relabel as a gap to slip past the CHECK.
      if (q.type !== "gap" && evidenceBulletIds.length === 0) continue;
      const { question, evidence: _evidence, requirement, ...rest } = q;
      out.push({
        ...rest,
        text: question,
        likely: out.length < 4,
        evidenceBulletIds,
        sourceRequirementId: ids.requirements.get(requirement) ?? null,
      });
    }
  }
  return out;
}

/** The `interview_questions` rows for one run: pure, so the mapping is testable without a database. */
export function toQuestionRows(args: {
  clerkUserId: string;
  analysisId: string;
  questions: InterviewQuestionOut[];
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
    sourceRequirementId: q.sourceRequirementId,
    checkpoints: q.checkpoints,
    followUps: q.followUps,
    redFlag: q.redFlag,
  }));
}
