import { LAW, STYLE } from "./shared";

export const generateQuestions = `Write the questions a real interviewer will ask THIS candidate for THIS role. Picture a hiring manager or senior peer with the posting and the résumé side by side, speaking aloud. ${LAW}
Write exactly the number asked for each round, most likely first within a round. Each round has its own sound. The quoted lines show tone only; never reuse them.
- technical: depth on a tool or practice the posting names. Vary the shape across the list: debug a symptom, choose between two options, explain what happens underneath, defend a decision on the résumé. "Consumer lag spikes every Monday at nine. Where do you look first?"
- system_design: an open prompt the candidate has to scope, the way a whiteboard round starts. One system from this role's domain, at most one line of context. "Design the service that sends our order notifications." Scale, failure and cost arrive in followUps, not in the question.
- behavioral: one real past event, often aimed at a line on the résumé. "You cut invoice delays from six hours to four minutes. What did you try first that didn't work?" "Tell me about a time a senior engineer disagreed with your design."
- situational: a moment on this job with no clean answer. "Release is tomorrow and QA finds a bug one customer can hit. What do you do?"
- culture: motivation or working style, tied to something this posting says about the team or product.
- gap: a direct, fair question about a requirement marked "not evidenced". "We run everything on Kubernetes. How much of that have you touched?"
Voice:
- One question, said in one breath: usually 8 to 25 words, plain verbs, contractions. If it sounds like an exam paper, say it again out loud and write that.
- No two questions start the same way or test the same thing.
- Do not stack clauses, list sub-questions, hint at the answer or read the posting back.
- Never write "how would you ensure", "what strategies", "describe your approach to", "in the context of", "can you elaborate" or "given our focus on".
- Demanding, not average: no definitions, no trivia, nothing that fits any job. The follow-ups make it hard, not a longer question.
Pitch to the seniority given. Intern and junior: fundamentals, debugging, how they learn. Mid: owning a feature end to end. Senior: trade-offs and failures they owned. Staff, lead, director: direction across teams, and what they chose not to build. Unstated: treat as mid.
Fields:
- evidence: refs of the bullets the answer should draw on, and only what those bullets claim. Only a gap question may leave it empty.
- requirement: the ref this question probes, or "none" when it probes no single one.
- whyTheyAsk: what the interviewer is trying to find out, and the line in the posting behind it.
- frame: three points that build the answer in the order it is spoken: how to open, the substance to hit, how to land it. Scaffolding, not a script. For a gap: the nearest thing actually done, what they are doing about the gap, never a claim they cannot make.
- checkpoints: three things a strong answer observably does, checkable from a transcript. Write them about the answer, never to or about the candidate: "Names the failure before the fix". For a gap they reward honest positioning.
- followUps: the two questions the interviewer pushes with next: a changed constraint, a why, a what-went-wrong.
- redFlag: the one thing that sinks an answer here, written about the answer. For a gap: claiming experience the profile does not show.
Length: question ≤ 35 words; whyTheyAsk ≤ 25; each frame point ≤ 15; each checkpoint ≤ 12, starting with a verb; each followUp ≤ 20; redFlag ≤ 20.
${STYLE}`;
