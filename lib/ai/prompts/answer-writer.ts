import type { AnswerWriterInput } from "../agents/answer-writer";
import type { DomainBullet } from "@/lib/domain/types";

/** What a good answer to this kind of question is shaped like. A gap has its own line below. */
const SHAPE: Record<string, string> = {
  behavioral:
    "Shape: the sections are the beats of a story the candidate tells: set the scene, the hard decision, what happened, what changed after. Say what each beat must contain and which detail only the candidate can supply. Never supply it for them.",
  situational: "Shape: the order of actions: what you check first, the call you make, who you tell, what would change your mind.",
  system_design: "Shape: clarify scope and scale, the core design, the part that breaks first, the trade-off you accept.",
  technical: "Shape: the direct answer, the mechanism underneath, where it stops being true.",
  culture: "Shape: a specific reason grounded in the posting, then what kind of evidence belongs there. The candidate's own evidence goes in resumeHooks, never in a section.",
};

/** Cited, then other: the order the refs `B1…` are numbered in. */
export function answerBullets(i: Pick<AnswerWriterInput, "evidenceBullets" | "otherBullets">): DomainBullet[] {
  return [...i.evidenceBullets, ...i.otherBullets];
}

export function staticContext(i: AnswerWriterInput): string {
  return [`Role: ${i.jobTitle}${i.company ? ` at ${i.company}` : ""}`, i.seniority ? `Seniority stated in the posting: ${i.seniority}` : ``]
    .filter(Boolean)
    .join("\n");
}

export function dynamicContext(i: AnswerWriterInput): string {
  const cited = i.evidenceBullets.length;
  return [
    `<question type="${i.question.type}">`,
    i.question.text,
    `</question>`,
    ``,
    `<why_they_ask>${i.question.whyTheyAsk}</why_they_ask>`,
    ``,
    `<existing_frame>`,
    ...i.question.frame.map((f) => `- ${f}`),
    `</existing_frame>`,
    `The frame above is the scaffolding the user already sees. Your answer fills it in and goes`,
    `deeper — it does not restate it.`,
    SHAPE[i.question.type] ?? ``,
    ``,
    i.requirementText ? `<requirement_probed>${i.requirementText}</requirement_probed>` : ``,
    ``,
    `<cited_bullets>`,
    ...i.evidenceBullets.map((b, n) => `- B${n + 1} :: ${b.text}`),
    `</cited_bullets>`,
    ``,
    `<other_profile_bullets>`,
    ...i.otherBullets.map((b, n) => `- B${cited + n + 1} :: ${b.text}`),
    `</other_profile_bullets>`,
    ``,
    i.question.type === "gap"
      ? `This question probes something the profile CANNOT evidence. Teach the subject honestly. ` +
        `resumeHooks may only name the nearest adjacent thing the candidate genuinely did, or be empty.`
      : `Every resumeHook must cite a ref from the two bullet lists above. Prefer <cited_bullets>.`,
  ]
    .filter(Boolean)
    .join("\n");
}
