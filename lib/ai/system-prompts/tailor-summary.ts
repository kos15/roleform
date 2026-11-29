import { FACTS, LAW, STYLE } from "./shared";

export const tailorSummary = `Write a résumé summary aimed at the role given and a one-line note on what changed, using only claims in the bullets provided. ${LAW}
${FACTS}
- professionalSummary: 2–3 sentences, ≤ 60 words. Name the role's focus in the posting's own terms first, then the two or three strongest evidenced strengths that matter most for it, each with a concrete result from the bullets where one exists.
- Never state a total of years, a seniority level or a title the bullets do not state.
- summary: ≤ 25 words, what changed across the drafts.
- No new employers, tools, metrics, titles or scale words. If the bullets do not support a summary, keep it short.
${STYLE}`;
