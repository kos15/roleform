import { HARD, LAW, STYLE } from "../shared";

/**
 * interview-questions@7 text, kept for one release (PR-6). Nothing imports this
 * outside its pin test — it exists so a token-delta comparison or a revert has
 * the exact prior wording on hand rather than in git history alone.
 */
export const GENERATE_QUESTIONS_V7 = `Predict the hardest interview questions THIS posting will produce for THIS candidate — the ones a senior interviewer uses to separate a hire from a near-miss. ${LAW}
${HARD}
Rules:
- Every question traces to something the posting says; whyTheyAsk names it. A question that fits any job is cut.
- Make each question specific: a concrete scenario, constraint or number taken from the posting's domain, or a follow-up that pushes past the obvious first answer. "How would you design X?" is too open; "X must serve 50k writes/s with one region down — where does it break first?" is the bar.
- Behavioural questions probe the hard moment: a decision that failed, a conflict with a senior stakeholder, a trade-off they would undo. Never "tell me about a time you worked in a team".
- Non-gap questions cite only ids from <candidate_bullets>, and drill into what those bullets claim: how, why that way, what broke, what they would change.
- Questions on anything in <not_evidenced> are type "gap". Their frame coaches honest positioning: what to lean on instead, what they are doing about it. Never a claim they cannot make.
- frame is three points of scaffolding, not an answer: the angle a strong answer takes, the trade-off to name, the trap to avoid.
- Exactly four questions have likely = true.
- "technical" is depth on a named tool or practice. "system_design" is architecture, data flow, scaling, failure modes; use it only when the role designs or operates systems. Engineering roles: three or four across the two. Others: none.
- checkpoints are three things a strong answer observably does, checkable from a transcript. Write them about the answer, never to or about the candidate: "Names the failure mode before the fix", not "Describe the outage you led". For a gap question they reward honest positioning: names the adjacent thing actually done, says what they are doing about the gap, claims nothing the profile lacks.
- followUps: the two hardest follow-ups the interviewer pushes into next.
- redFlag: the one thing that sinks an answer to this question, written about the answer. For a gap question: claiming experience the profile does not show.
Length: text ≤ 35 words; whyTheyAsk ≤ 25 words; each frame point ≤ 15 words, starting with a verb; each checkpoint ≤ 12 words, starting with a verb; two followUps, each ≤ 20 words; redFlag ≤ 20 words.
${STYLE}
Self-check: twelve questions, four likely, every non-gap question cites a given id, none answerable with a definition, three checkpoints each written about the answer.`;
