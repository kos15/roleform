import "server-only";
import { LearningPlanSchema, type LearningPlanOut } from "../schemas/learning-plan";
import { PROMPT_VERSIONS, SYSTEM } from "../system-prompts";
import { checkStagedBullet, noUrls, scanTone } from "@/lib/domain/guardrails";
import type { EvidenceBucket } from "@/lib/domain/severity";
import { defineAgent } from "./define";
import * as prompt from "../prompts/learning-planner";

export interface SynthesisGap {
  skillName: string;
  evidence: EvidenceBucket;
  /** The stored requirement text and its verbatim JD span, for grounding. */
  requirementText: string;
  evidenceQuote: string;
  /** What the profile DOES show near this skill. Null when nothing does. */
  currentEvidence: string | null;
  /** The bullet that becomes rewritable. Null when no bullet could be bound. */
  existingBullet: { id: string; text: string } | null;
  /** The one scheduled resource; null when nothing is scheduled for this gap. */
  material: {
    title: string;
    author: string | null;
    /** "14:20–26:05", "Chapter 4", "docs/routing.md" — never a URL. */
    entry: string | null;
    durationMin: number;
    /** Precomputed at ingest. The only chunk-derived text that reaches here. */
    summary: string | null;
  } | null;
}

export interface LearningPlannerInput {
  jobTitle: string;
  /** Canonical skills the profile already evidences. The opening leads with these. */
  matchedStrengths: string[];
  budgetMin: number | null;
  gaps: SynthesisGap[];
}

/** Fields left empty although the gap was given the bullet or material to write them from. */
function missingFields(value: LearningPlanOut, i: LearningPlannerInput): number {
  const given = new Map(i.gaps.map((g) => [g.skillName, g]));
  return value.gaps.reduce((n, gap) => {
    const source = given.get(gap.skillName);
    return (
      n +
      (source?.existingBullet && !gap.unlocksBulletDraft.trim() ? 1 : 0) +
      (source?.material && !gap.materialNote.trim() ? 1 : 0)
    );
  }, 0);
}

/**
 * LearningPlanner — S6, the plan synthesiser. Exactly one model call per run
 * (N12), so it has no Jev checker: a check is a model call too. Its guards
 * stay in `verify`, scoped to the prose fields they were written for, so the
 * declared guard lists are empty. PII is redacted line by line in the prompt builder
 * (lib/ai/prompts/learning-planner.ts).
 */
export const learningPlanner = defineAgent({
  name: "synthesise_learning_plan",
  promptVersion: PROMPT_VERSIONS.synthesisePlan,
  model: "writer",
  schema: LearningPlanSchema,
  system: SYSTEM.synthesisePlan,
  dynamicContext: prompt.dynamicContext,
  reasoningEffort: "low",
  maxOutputTokens: 6_000,
  // COST-3: one repair retry per stage. No backoff loop around a paid API.
  retries: 1,
  inputGuards: [],
  outputGuards: [],
  verify: (value, i) => {
    const wantedSkills = new Set(i.gaps.map((g) => g.skillName));
    const gapByName = new Map(i.gaps.map((g) => [g.skillName, g]));

    const problems: string[] = [];

    const returned = new Set(value.gaps.map((g) => g.skillName));
    const stray = [...returned].filter((s) => !wantedSkills.has(s));
    if (stray.length > 0) {
      problems.push(`These skills were not in <gaps>: ${stray.join(", ")}. Echo the names exactly.`);
    }
    const missing = [...wantedSkills].filter((s) => !returned.has(s));
    if (missing.length > 0) {
      problems.push(`You dropped these gaps: ${missing.join(", ")}. Return one entry per gap.`);
    }

    for (const gap of value.gaps) {
      const source = gapByName.get(gap.skillName);
      if (!source) continue;

      // OUT-2. An empty draft is allowed when no bullet was bound; a draft
      // that stages a claim they can make today never is.
      if (source.existingBullet && gap.unlocksBulletDraft.trim()) {
        const staged = checkStagedBullet({
          draft: gap.unlocksBulletDraft,
          sourceBulletText: source.existingBullet.text,
        });
        if (!staged.ok) problems.push(`${gap.skillName}: ${staged.reason}`);
      }
    }

    // OUT-6, the hard half.
    const prose = [
      value.opening,
      value.sequenceNote,
      ...value.gaps.flatMap((g) => [g.whyItMatters, g.materialNote]),
    ].join(" ");
    const tone = scanTone(prose);
    if (!tone.ok) {
      problems.push(
        `Remove language about ${tone.violations.join(" and ")}. Gaps are specific and learnable, ` +
          `and nothing may speculate about their chances or compare them to anyone.`,
      );
    }

    // GR-3, defense in depth on top of OUT-1: the schema has nowhere to
    // put a resource's URL (the serialiser reads it from the database),
    // so a URL in the narrative prose can only be one the model wrote
    // unprompted.
    const urlProblem = noUrls(prose);
    if (urlProblem) problems.push(urlProblem);

    return problems.length > 0 ? problems.join("\n") : null;
  },
  // Asked for once, never failed on: a plan without them still ships.
  prefer: (value, i) =>
    missingFields(value, i) > 0
      ? "Some gaps were given their bullet or material but returned an empty field. Fill unlocksBulletDraft where a bullet is given and materialNote where material is given."
      : null,
  worse: (rewrite, first, i) => missingFields(rewrite, i) > missingFields(first, i),
});
