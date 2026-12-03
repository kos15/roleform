import type { AnswerGraderInput } from "../agents/answer-grader";

export function staticContext(i: AnswerGraderInput): string {
  return [`Role: ${i.jobTitle}${i.company ? ` at ${i.company}` : ""}`, i.seniority ? `Seniority stated in the posting: ${i.seniority}` : ``]
    .filter(Boolean)
    .join("\n");
}

export function dynamicContext(i: AnswerGraderInput): string {
  return [
    `<question type="${i.question.type}">`,
    i.question.text,
    `</question>`,
    ``,
    `<why_they_ask>${i.question.whyTheyAsk}</why_they_ask>`,
    ``,
    `<rubric source="${i.rubric.source}">`,
    ...i.rubric.points.map((p, n) => `${n + 1}. ${p}`),
    `</rubric>`,
    ``,
    ...(i.rubric.source === "checkpoints" ? [`<frame>`, ...i.question.frame.map((f) => `- ${f}`), `</frame>`, ``] : []),
    i.question.redFlag ? `<red_flag>${i.question.redFlag}</red_flag>` : ``,
    i.requirementText ? `<requirement_probed>${i.requirementText}</requirement_probed>` : ``,
    ``,
    `<cited_bullets>`,
    ...i.evidenceBullets.map((b) => `- id=${b.id} :: ${b.text}`),
    `</cited_bullets>`,
    ``,
    `<other_profile_bullets>`,
    ...i.otherBullets.map((b) => `- id=${b.id} :: ${b.text}`),
    `</other_profile_bullets>`,
    ``,
    i.question.type === "gap"
      ? `This question probes something the profile CANNOT evidence. Reward honest positioning; a claim of that experience is an unbacked claim.`
      : `Coach only from the bullets above or a plan the candidate states in the answer.`,
    ``,
    `<candidate_answer>`,
    // Brackets neutralised, not tags stripped: a strip can re-form the tag it removed.
    i.answerText.replace(/</g, "‹").replace(/>/g, "›"),
    `</candidate_answer>`,
  ]
    .filter(Boolean)
    .join("\n");
}
