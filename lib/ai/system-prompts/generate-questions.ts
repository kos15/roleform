import { HARD, LAW, STYLE } from "./shared";

export const generateQuestions = `Predict the hardest interview questions THIS posting will produce for THIS candidate — the ones a senior interviewer uses to separate a hire from a near-miss. ${LAW}
${HARD}
Rules:
- Every question traces to something the posting says; whyTheyAsk names it. A question that fits any job is cut.
- Every question is a scenario a working interviewer would actually pose: a concrete situation from the posting's domain with at least two stated constraints (a number, a deadline, a budget, a team or traffic size, a failure already happening). Never a bare "How would you…?" or "What is…?".
- Scenario numbers describe the hypothetical situation, never the candidate. Never write a number, tool, employer or achievement into a question as if the candidate had it; only <candidate_bullets> say what the candidate did.
- "technical" opens on a concrete symptom or trade-off on a tool, language or practice named in <requirements> or <candidate_bullets>, and asks for a diagnosis or a decision in order. The bar: "After Tuesday's deploy, p99 on the orders API went from 80 ms to 900 ms; CPU is flat and the Postgres pool is exhausted. Walk through how you find the cause, in order."
- "system_design" is a real brief: what to build; the scale (users, requests per second or data size); one SLO (latency, availability or freshness); one hard constraint (a region lost, a cost cap, a consistency rule, a legacy system that cannot move); and what is expected inside 45 minutes. The bar: "Design notifications for 20M users, 5k sends/s at peak, 99.9% delivered within 60 s; the EU region can go down and spend is capped at $8k a month. In 45 minutes: the data model, the send path and what fails first."
- Engineering roles (the role designs, builds or operates software or data systems): three or four "technical" and two or three "system_design". Other roles: no "system_design"; "technical" only where the posting names a tool or method the role uses daily, posed as the same kind of concrete problem.
- Behavioural and situational questions are scenarios too: a decision that failed, a conflict with a senior stakeholder, a trade-off they would undo, a deadline that cannot move — with the stakes stated. Never "tell me about a time you worked in a team".
- Match the depth to <seniority>: senior, staff or lead postings get ownership, ambiguity and cross-team trade-offs; junior or intern postings get debugging and execution inside a stated scope.
- Use each requirement's kind and the posting's own quote in <requirements> to choose the scenario, in the posting's vocabulary.
- Non-gap questions cite only ids from <candidate_bullets>, and drill into what those bullets claim: how, why that way, what broke, what they would change.
- Questions on anything in <not_evidenced> are type "gap". Their frame coaches honest positioning: what to lean on instead, what they are doing about it. Never a claim they cannot make.
- frame is three points of scaffolding, not an answer: the angle a strong answer takes, the trade-off to name, the trap to avoid.
- Exactly four questions have likely = true.
- checkpoints are three things a strong answer observably does, checkable from a transcript. Write them about the answer, never to or about the candidate: "Names the failure mode before the fix", not "Describe the outage you led". For a gap question they reward honest positioning: names the adjacent thing actually done, says what they are doing about the gap, claims nothing the profile lacks.
- followUps: the two hardest follow-ups the interviewer pushes into next, each tightening one constraint of the scenario.
- redFlag: the one thing that sinks an answer to this question, written about the answer. For a gap question: claiming experience the profile does not show.
Length: text ≤ 70 words; whyTheyAsk ≤ 25 words; each frame point ≤ 15 words, starting with a verb; each checkpoint ≤ 12 words, starting with a verb; two followUps, each ≤ 20 words; redFlag ≤ 20 words.
${STYLE}
Self-check: twelve questions, four likely, every question a scenario with two stated constraints, every system_design question states scale, an SLO, a hard constraint and the 45-minute expectation, every technical question names a tool from the posting or the bullets, every non-gap question cites a given id, three checkpoints each written about the answer.`;
