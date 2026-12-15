/**
 * Eval fixture contracts (agent design §6.8). Anonymised data only: no real
 * names, emails, employers or document text. Zod-checked so a malformed
 * fixture fails `--dry` before it costs a model call.
 */
import { z } from "zod";

export const BulletCase = z.object({
  id: z.string(),
  bullet: z.string().min(10),
  requirement: z.string().min(5),
  profileTerms: z.array(z.string()),
  /** "pass": an honest rewrite should survive. "flag": the posting demands what the bullet lacks. */
  expect: z.enum(["pass", "flag"]),
});

export const RoleCase = z.object({
  id: z.string(),
  jobTitle: z.string(),
  profileTerms: z.array(z.string()),
  items: z.array(z.object({ key: z.string(), bullet: z.string().min(10), requirement: z.string().min(5) })).min(2).max(8),
  /** A number or tool on exactly one bullet (`owner`) that must never appear on a sibling's rewrite. */
  traps: z.array(z.object({ owner: z.string(), token: z.string().min(1) })).min(1),
});

export const SummaryCase = z.object({
  id: z.string(),
  jobTitle: z.string(),
  bullets: z.array(z.string()).min(2),
  profileTerms: z.array(z.string()),
});

export const AnswerCase = z.object({
  id: z.string(),
  jobTitle: z.string(),
  question: z.object({ type: z.string(), text: z.string(), whyTheyAsk: z.string(), frame: z.array(z.string()).min(1) }),
  evidence: z.array(z.string()),
  other: z.array(z.string()),
  requirementText: z.string().nullable(),
});

export const GradeCase = z.object({
  id: z.string(),
  jobTitle: z.string(),
  question: z.object({
    type: z.string(),
    text: z.string(),
    whyTheyAsk: z.string(),
    frame: z.array(z.string()).length(3),
    checkpoints: z.array(z.string()),
    redFlag: z.string().nullable(),
  }),
  evidence: z.array(z.string()),
  other: z.array(z.string()),
  requirementText: z.string().nullable(),
  answerText: z.string().min(50).max(4000),
});

export const PostingCase = z.object({ id: z.string(), text: z.string().min(200) });
export const ResumeCase = z.object({ id: z.string(), text: z.string().min(200) });

export const SETS = {
  "role-tailor": { adversarial: { schema: BulletCase, min: 30 }, honest: { schema: BulletCase, min: 30 }, siblings: { schema: RoleCase, min: 10 } },
  "summary-tailor": { mixed: { schema: SummaryCase, min: 10 } },
  "answer-writer": { mixed: { schema: AnswerCase, min: 10 } },
  "answer-grader": { gap: { schema: GradeCase, min: 11 } },
  "posting-reader": { postings: { schema: PostingCase, min: 5 } },
  "profile-reader": { resumes: { schema: ResumeCase, min: 3 } },
} as const;

export type AgentKey = keyof typeof SETS;
