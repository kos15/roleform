import type { QuestionWriterInput } from "../agents/question-writer";
import { mixSentence } from "@/lib/domain/question-mix";
import { refs } from "./refs";

export function staticContext(i: QuestionWriterInput): string {
  const ref = refs("R", i.requirements.length);
  const absent = new Set(i.absentRequirementIds);
  return [
    `Role: ${i.jobTitle}${i.company ? ` at ${i.company}` : ""}`,
    `Seniority: ${i.seniority ?? "unstated"}`,
    mixSentence(i.mix),
    ``,
    `<requirements>`,
    ...i.requirements.map(
      (r, n) =>
        `- ${ref[n]} [${r.necessity}, mentioned ${r.mentionCount}×${absent.has(r.id) ? ", not evidenced" : ""}] ${r.text}`,
    ),
    `</requirements>`,
  ].join("\n");
}

export function dynamicContext(i: QuestionWriterInput): string {
  const ref = refs("B", i.bullets.length);
  return [`<candidate_bullets>`, ...i.bullets.map((b, n) => `- ${ref[n]} :: ${b.text}`), `</candidate_bullets>`].join("\n");
}
