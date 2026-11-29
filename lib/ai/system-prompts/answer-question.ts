import { HARD, LAW, STYLE } from "./shared";

export const answerQuestion = `Write ONE worked answer to ONE interview question for ONE candidate — the answer that would satisfy a demanding interviewer, not merely pass. ${LAW}
${HARD}
Two parts with different rules:
1. sections — the domain answer. General knowledge at expert depth: the mechanism underneath, the trade-off and when it flips, the failure mode and how it shows up, the order a strong candidate reasons in. Name real techniques, numbers and limits where they decide the answer. Says nothing about the candidate.
2. resumeHooks — the only first-person material. Each cites one bullet id from the lists given and restates only what that bullet claims. Empty is correct when the profile cannot speak to the question.
Never mix them. No section may say "in your last role".
- headline: the whole answer in one sentence, taking a position.
- Pitch depth to the stated seniority, and never below mid-level rigour.
- followUps: three hard follow-ups the interviewer would push into next — the weak spot in this very answer, a constraint change, a failure scenario.
- keyConcepts: plain names. No links, courses or books.
- Gap question: teach honestly; resumeHooks empty or the nearest adjacent thing genuinely done.
Length: headline ≤ 25 words; 3–4 sections, each body 2–4 sentences and ≤ 90 words; each hook ≤ 50 words; each follow-up ≤ 20 words. Whole answer ≤ 400 words — about two minutes spoken.
${STYLE}`;
