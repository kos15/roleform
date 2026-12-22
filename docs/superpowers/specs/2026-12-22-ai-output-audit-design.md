# AI output audit — design (2026-12-22)

**Goal.** Interview questions that sound like an interviewer, in a real mix of rounds, and fewer
tokens per use with nothing useful removed. No migration, no new model call, no ceiling or quota
change (N12, N13, N22 untouched). "Structural" in the request is read as situational.

**Rule for every cut:** a token goes only if (a) nothing reads it, (b) the server already holds it,
or (c) the same instruction is stated elsewhere in the same prompt. Anything else is quality.

## D1 — Interview questions (`interview-questions@8`)

What was wrong at @7:
- The shared difficulty bar plus "How would you design X? is too open" forces every family into one
  shape: a stress scenario with a number in it. Real design rounds open with "Design X".
- Nothing sets the mix. The model may return eleven technical questions.
- Seniority is on the analysis row and never sent.
- `sourceRequirementText` is matched back by exact string, so a paraphrase silently loses the link
  that the Learning binder and the worked answer both read.
- "Exactly four likely" costs a full regeneration when the model marks five.
- Absent requirements are listed twice; every bullet carries a 36-character UUID (~22 tokens).

Decisions:
1. `lib/domain/question-mix.ts` (PURE): `questionMix({ title, seniority, absentCount })` returns a
   count per `QuestionType`, always summing to 12.

   | Role | technical | system_design | behavioral | situational | culture | gap |
   |---|---|---|---|---|---|---|
   | Engineering, mid/senior/staff/lead/director/unstated | 3 | 2 | 3 | 1 | 1 | 2 |
   | Engineering, junior | 4 | 1 | 3 | 1 | 1 | 2 |
   | Engineering, intern | 4 | 0 | 3 | 2 | 1 | 2 |
   | Everything else | 3 | 0 | 4 | 2 | 1 | 2 |

   `gap` is `min(2, absentCount)`. Each gap slot not used goes to situational first, then technical.
   Engineering is decided from the title by a word-bounded pattern (engineer, developer, programmer,
   architect, SRE, DevOps, data scientist, …), excluding sales/recruiting titles that contain one of
   those words ("Sales Engineer", "Business Developer", "Developer Relations", "Technical Recruiter").
2. The schema is built per run and has **one array per family, exact length**. The mix is therefore
   unrepresentable any other way, `type` is never written by the model, and a family with a count of
   zero has no key. Within a family, most likely first.
3. `likely` is not written by the model. The server flags exactly four: the first question of each
   family in this order — technical, system_design, behavioral, situational, gap, culture — skipping
   empty families, topping up with second questions in the same order. Output order: the four likely
   first, then round-robin across families.
4. Short refs. Bullets are `B1…Bn`, requirements `R1…Rn`; `evidence` is an array of a z.enum of the
   bullet refs, `requirement` a z.enum of the requirement refs (gap: absent refs only). An invented id
   is unrepresentable. The server maps refs to UUIDs. Non-gap `evidence` has min 1 (N2; the CHECK
   stays). Gap `evidence` may be empty.
5. Requirements are listed once, each marked `not evidenced` when absent. All are sent (the reader
   caps them at 30). `MAX_QUESTION_BULLETS` 40 → 24: ranked, so the cut falls on bullets no
   requirement cites.
6. `lib/domain/question-voice.ts` (PURE): `voiceProblems(texts)` flags stock AI phrasing, more than one
   question mark, over 45 words, and three or more questions sharing their first three words. `verify`
   sends a correction only when **three or more** questions are flagged; one stiff question is not
   worth regenerating twelve.
7. The candidate-claim check on checkpoints and red flags stays.

> Superseded in part by Ruling 1 of the plan (`docs/superpowers/plans/2026-12-22-ai-output-audit.md`): one flat
> list with a stated mix, not one array per family, because six copies of the schema cost ~1,200 tokens a call.
> The voice check is soft: it may ask for one rewrite and can never fail the stage.

Prompt text (exact):

```
Write the questions a real interviewer will ask THIS candidate for THIS role. Picture a hiring manager or senior peer with the posting and the résumé side by side, speaking aloud. ${LAW}
There is one list per interview round, most likely question first. Each round has its own sound. The quoted lines show tone only; never reuse them.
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
- requirement: the ref this question probes.
- whyTheyAsk: what the interviewer is trying to find out, and the line in the posting behind it.
- frame: three points that build the answer in the order it is spoken: how to open, the substance to hit, how to land it. Scaffolding, not a script. For a gap: the nearest thing actually done, what they are doing about the gap, never a claim they cannot make.
- checkpoints: three things a strong answer observably does, checkable from a transcript. Write them about the answer, never to or about the candidate: "Names the failure before the fix". For a gap they reward honest positioning.
- followUps: the two questions the interviewer pushes with next: a changed constraint, a why, a what-went-wrong.
- redFlag: the one thing that sinks an answer here, written about the answer. For a gap: claiming experience the profile does not show.
Length: question ≤ 35 words; whyTheyAsk ≤ 25; each frame point ≤ 15; each checkpoint ≤ 12, starting with a verb; each followUp ≤ 20; redFlag ≤ 20.
${STYLE}
```

Prep tab: `followUps` and `redFlag` are generated and stored for every question but shown only in
Practice. Show both on the Prep card ("They'll push on", "What sinks it"), when present.

## D2 — Worked answers (`question-answer@6`)

- Drop `HARD` (a rule about questions, in a call that writes none; depth is already demanded above it).
- `followUps` leaves the model schema. The question's own two are stored in the answer row, so there is
  one set, not two that disagree. The answer panel shows follow-ups only when the Prep card did not
  (questions written before F34 have none; those older answers still show theirs).
- Bullets go in as `B1…Bn`; `resumeHooks[].bullet` is an enum of those refs (free string when no bullets).
  The stored shape (`bulletId`, UUID) does not change.
- One line chosen by question type, in the dynamic block, so a behavioural answer stops coming back as
  a lecture:
  - behavioral: `Shape: the sections are the beats of a story the candidate tells: set the scene, the hard decision, what happened, what changed after. Say what each beat must contain and which detail only the candidate can supply. Never supply it for them.`
  - situational: `Shape: the order of actions: what you check first, the call you make, who you tell, what would change your mind.`
  - system_design: `Shape: clarify scope and scale, the core design, the part that breaks first, the trade-off you accept.`
  - technical: `Shape: the direct answer, the mechanism underneath, where it stops being true.`
  - culture: `Shape: a specific reason grounded in the posting, then evidence from how the candidate already works.`
  - gap: none (the existing gap line covers it).
- Grader (`answer-grade@1`, text unchanged): bullets are listed without ids. Nothing in its output cites one.

## D3 — Tailoring (`tailor-bullets@6`)

- Order `transform` before `rewrittenText`: decide, then write. `rewrittenText` is `""` for `verbatim` and `omit`;
  the server uses the member's own text. A rephrase identical to the source is stored as verbatim.
- `sourceBulletId` leaves the schema and the prompt. One call has one bullet; the server sets the FK
  (N1), so a wrong id is unrepresentable rather than checked.
- The Jev check is skipped when the text is unchanged: there is nothing to have invented.
- The prompt says "no new facts" four times (LAW, FACTS, Forbidden, Self-check). It says it once in
  FACTS and once as the self-check. Rules, example and length stay.

## D4 — Learning plan (`learning-plan@5`)

- `jdQuote` leaves the schema: the server stores the requirement's own `evidenceQuote`. The model was
  copying a string we already hold, then paying a retry when the copy was imperfect.
- `resources: [{id, note}]` becomes `materialNote` (string, `""` when no material). At most one
  resource per gap reaches the call, so the id decided nothing. OUT-1's database half stays.

## D5 — Smaller cuts

- `analyze-jd@5`: `usedRegions` removed. Generated on every run, rendered nowhere.
- `coding-challenge@5`: for JavaScript the schema has no `solution`; the server copies `referenceJs`,
  which was the same code written twice. The prompt's solution line covers Python, Java and C++ only.
- Revision decks: a shorter budget is the top slice of a longer deck already built (round-robin by
  topic, priority order). Read in `getDecks`, in `buildRevisionDeck` before any allowance check, and in
  the client after a build. No model call, no session used.

## D6 — The control form

- `docs/product/ai-audit.md`: one register row per agent (runs when, tokens before and after, output
  fields and who reads each, guards, verdict), the checklist a prompt change must pass, and the section
  audit.
- `pnpm audit:ai` (`scripts/ops/ai-audit.ts`): prints system, schema and total estimated tokens per agent
  from the live definitions. Characters ÷ 4, labelled an estimate. No key, no database, no model.
- `tests/structure/ai-audit.test.ts`: every agent in the roster has a row; every top-level output field
  it returns is named in that row; no system prompt exceeds its character budget.

## Not done here

Merging or removing sections (owner's call — recommendations are in the audit); changing reasoning
effort, batching bullets, or estimates in `lib/domain/tokens.ts` (all need live evals first).
