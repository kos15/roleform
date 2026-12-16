import "server-only";
import { InterviewQuestionsSchema } from "../schemas/interview-questions";
import { PROMPT_VERSIONS, SYSTEM } from "../system-prompts";
import type { DomainBullet, DomainRequirement } from "@/lib/domain/types";
import { scriptsCandidateClaim } from "@/lib/domain/guardrails";
import { defineAgent } from "./define";
import * as prompt from "../prompts/question-writer";

export interface QuestionWriterInput {
  jobTitle: string;
  company: string;
  seniority: string | null;
  requirements: DomainRequirement[];
  bullets: DomainBullet[];
  absentRequirements: DomainRequirement[];
}

/**
 * QuestionWriter — the questions this posting invites (F7). N2 is a database
 * CHECK; `verify` catches a violation first so it costs one corrective retry
 * rather than a 500. The posting-derived part of the prompt comes first.
 */
export const questionWriter = defineAgent({
  name: "interview_questions",
  promptVersion: PROMPT_VERSIONS.generateQuestions,
  model: "writer-deep",
  schema: InterviewQuestionsSchema,
  system: SYSTEM.generateQuestions,
  staticContext: prompt.staticContext,
  dynamicContext: prompt.dynamicContext,
  reasoningEffort: "medium",
  maxOutputTokens: 16_000,
  timeoutMs: 120_000,
  retries: 1,
  inputGuards: ["pii", "protected"],
  // GR-4: "prep" scope — a question can honestly ask about a weakness.
  outputGuards: ["no_urls", "tone_prep"],
  verify: (value, i) => {
    const validIds = new Set(i.bullets.map((b) => b.id));
    const problems: string[] = [];
    const invented = value.questions.flatMap((q) => q.evidenceBulletIds.filter((id) => !validIds.has(id)));
    if (invented.length > 0) {
      problems.push(`These bullet ids do not exist: ${[...new Set(invented)].join(", ")}. Use only ids from <candidate_bullets>.`);
    }
    const unevidenced = value.questions.filter((q) => q.type !== "gap" && q.evidenceBulletIds.length === 0);
    if (unevidenced.length > 0) {
      problems.push(`${unevidenced.length} non-gap question(s) cite no evidence. Cite a bullet id, or type the question "gap".`);
    }
    const likely = value.questions.filter((q) => q.likely).length;
    if (likely !== 4) problems.push(`Exactly four questions must have likely = true; you marked ${likely}.`);
    const scripted = value.questions.filter((q) => [...q.checkpoints, q.redFlag].some(scriptsCandidateClaim));
    if (scripted.length > 0) {
      problems.push(`${scripted.length} question(s) have a checkpoint or red flag that talks about the candidate. Write both about the answer ("Names the trade-off"), never about the candidate's own experience.`);
    }
    const designs = value.questions.filter((q) => q.type === "system_design" && !/\d/.test(q.text));
    if (designs.length > 0) {
      problems.push(`${designs.length} system_design question(s) state no scale. Give users, requests per second or data size, one SLO, one hard constraint and what is expected in 45 minutes.`);
    }
    // A concrete tool is one the profile evidences: an evidenced requirement's skill
    // or a skill on a shown bullet. An absent requirement's skill is not.
    const absentIds = new Set(i.absentRequirements.map((r) => r.id));
    const usable = (s: string) => s.trim().length >= 2;
    const skills = [
      ...i.requirements.filter((r) => !absentIds.has(r.id)).flatMap((r) => (r.skillName ? [r.skillName] : [])),
      ...i.bullets.flatMap((b) => b.skillNames ?? []),
    ]
      .filter(usable)
      .map((s) => s.toLowerCase());
    const absentSkills = [
      ...new Set(i.absentRequirements.flatMap((r) => (r.skillName && usable(r.skillName) ? [r.skillName] : []))),
    ].filter((name) => !skills.includes(name.toLowerCase()));
    // Case-sensitive on the skill's own spelling, and only where a tool is asked
    // about: "Go", "Make" or "Spark" must not trip on "a go-live slipped".
    for (const name of absentSkills) {
      const pattern = new RegExp(`(^|[^A-Za-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^A-Za-z0-9])`);
      const naming = value.questions.filter((q) => (q.type === "technical" || q.type === "system_design") && pattern.test(q.text)).length;
      if (naming > 0) {
        problems.push(`${naming} non-gap question(s) name ${name}, which the profile does not evidence: type them "gap" or ask about something in <candidate_bullets>.`);
      }
    }
    const vague = value.questions.filter(
      (q) => q.type === "technical" && !/\d/.test(q.text) && !skills.some((s) => q.text.toLowerCase().includes(s)),
    );
    if (vague.length > 0) {
      problems.push(`${vague.length} technical question(s) name no number and no tool from <requirements>. Open on a concrete symptom or trade-off on a named tool.`);
    }
    return problems.length > 0 ? problems.join(" ") : null;
  },
});
