# AI audit — the control form

One page to check before changing anything that spends tokens or puts generated text on screen.
Last full audit: 2026-12-22. Run `pnpm audit:ai` for today's sizes. `tests/structure/ai-audit.test.ts`
fails when an agent or a top-level output field is missing from §1 (fields inside a list are checked by eye), or a system prompt outgrows its budget.

**Not proven yet.** Nothing in the December change set has run against a live model: the audit environment has no
key. The open gates are in `PENDING.md` under "AI output audit".

## 1. Register — every agent, what it writes, and who reads it

A field nobody reads is paid for on every call. If the "read by" cell cannot be filled, delete the field.
"Input" is tokens per call on one fixed test case (22 bullets, 18 requirements), counted with the o200k tokenizer:
system prompt + schema + the run's own data. Reasoning and output tokens are not in it.

| Agent | Prompt | Runs | Input before → after | Output field → read by | Verdict |
|---|---|---|---|---|---|
| `extract_profile` | `extract-profile@4` | once per upload | unchanged | `basics`, `work`, `education`, `skills`, `projects`, `certificates`, `volunteer`, `awards`, `languages` → the profile review screen, then every other agent | keep |
| `transcribe_document` | `transcribe-document@2` | only for scans and photos | unchanged | `text` → `extract_profile` | keep |
| `analyze_jd` | `analyze-jd@5` | once per analysis | 1,197 → 1,151 | `meta` → results header, stop rules, seniority; `requirements` → coverage, tailoring, questions, learning | keep; dropped `usedRegions` (no reader) |
| `tailor_bullet` | `tailor-bullets@6` | once per tailored bullet, about 20–25 per analysis | 719 → 639 | `transform` → change label; `rewrittenText` → every résumé template | keep; the largest spend, so every token here counts about 22 times |
| `tailor_summary` | `tailor-summary@5` | once per analysis | unchanged (1,031) | `summary` → "what changed" line; `professionalSummary` → résumé | keep |
| `interview_questions` | `interview-questions@8` | once per analysis | 2,768 → 2,386 | `questions`: type → round tab; question, whyTheyAsk, frame → card; followUps and redFlag → card and practice; checkpoints → grading | keep; rewritten for voice and mix |
| `question_answer` | `question-answer@6` | on click, stored | 1,901 → 1,484 | `headline`, `sections`, `resumeHooks`, `keyConcepts` → answer panel | keep; follow-ups now come from the question |
| `answer_grade` | `answer-grade@1` | on click | 2,438 → 1,881 | `checkpoints`, `hits`, `misses`, `factCorrections`, `unbackedClaims`, `followUp`, `tip` → grade card | keep |
| `synthesise_learning_plan` | `learning-plan@5` | once per analysis, none without gaps | 1,440 → 1,201 | `opening`, `sequenceNote`, `gaps` → Learning tab | keep; the server fills the quote and course ids |
| `revision_cards` | `revision-cards@4` | on click, stored | unchanged (958) | `cards` → revision deck | keep; a shorter deck is now cut from a longer one, with no call |
| `quiz_round` | `quiz-round@4` | on click | unchanged (844) | `questions` → quiz | keep |
| `coding_challenge` | `coding-challenge@5` | on click; curated bank challenges are free | 1,172 → 1,142 | `topic`, `title`, `statement`, `constraints`, `examples`, `functionName`, `params`, `returnType`, `tests`, `hints`, `approach`, `optimalTime`, `optimalSpace`, `referenceJs`, `solution` → code screen and its sandbox | keep; JavaScript no longer writes its solution twice |
| `code_review` | `code-review@3` | on click | unchanged | `analysis`, `timeComplexity`, `spaceComplexity`, `timeVerdict`, `spaceVerdict`, `correctness`, `edgeCases`, `strengths`, `improvements` → review card | keep |

The Jev checkers (fabrication, answer claims, injection) also make model calls. They only judge text, so they have
no row here; F31's `ai_checkers` switch turns them off. A résumé bullet left unchanged no longer calls one.

**One analysis, same test case, 22 tailored bullets:** about 22,250 → 19,830 input tokens (−11%). Output also falls,
because the model no longer copies ids, quotes and unchanged bullets back; that part is not measured.

### What made the old questions sound generated

| Cause | Now |
|---|---|
| One shared "hard" bar pushed every question into a numeric stress scenario | Each round has its own sound, set by a spoken example |
| No mix was enforced, so a set could be nearly all technical | The server sets the count per round from the job title and seniority |
| The posting's seniority was never sent | It is, and the pitch changes from intern to director |
| Nothing checked how a question reads | Three or more stiff questions (stock phrases, stacked, over-long, repeated openings) trigger one rewrite |

## 2. Prompt-change checklist

Tick every line in the pull request.

- [ ] Every new output field has a reader on a screen or in a rule, named in §1.
- [ ] Nothing the server already holds is asked for again (ids, quotes, counts, ordering, flags).
- [ ] Items are named by short refs (`B1`, `R1`), never UUIDs: a UUID costs about 23 tokens each time.
- [ ] Each rule is stated once, in the system prompt or the schema, not both (PR-1).
- [ ] Data that does not change the answer is left out, and long lists are ranked, then cut (PR-5).
- [ ] Anything code can decide is decided by code (N12, N13).
- [ ] The version is bumped, the old text archived for one release, the hash re-pinned (PR-6).
- [ ] `pnpm audit:ai` before and after is in the PR body.
- [ ] `pnpm check:fabrication` is at zero for a tailoring or answer change (PR-7).
- [ ] Three real outputs were read aloud: a senior role, an intern role, a non-engineering role.

## 3. Sections — what earns its place

Judged on one question: does it help someone prepare for this interview? **Only three sections spend tokens on every
analysis.** Removing any of the "none" rows saves screen space and attention, not money.

| Section | AI spend | Helps prepare? | Recommendation |
|---|---|---|---|
| Résumés | every analysis; the largest share | Essential: gets the interview | Keep. All templates share one tailored set, so extra templates cost no tokens |
| Prep | one call per analysis; answers and grading on click | Essential: the core of preparation | Keep. Practice with grading is the most useful part, so lead with it |
| Learning | one call per analysis, none without gaps | High: turns gaps into a plan | Keep |
| Rapid prep: revise, quiz | on click | High in the last days before an interview | Keep |
| Rapid prep: code, databases | bank is free; a generated challenge or a review on click | High for engineers, noise for everyone else | Keep, and hide both for non-engineering titles |
| Rounds | none | High: dates and reminders | Keep |
| Roadmap | none | Medium; overlaps Study plan | Merge with Study plan into one "Plan" |
| Study plan | none | Medium; overlaps Roadmap | Merge, as above |
| Portfolio | none | Low: it is not interview preparation, and there is one per account, not per job | Move to Profile |
| Jobs | none | Low for a given interview; useful before one | Keep outside the analysis, where it is |

None of these section changes has been made. They remove or move things members use today, so they are the owner's
decision. Until then, `/admin` can switch Portfolio, Study plan, Roadmap, Rounds, Rapid prep or Jobs off for everyone
without a deploy (F31).

## 4. Considered and left alone

- **Tailoring several bullets in one call.** Fewer repeated prompts, but one bad bullet would fail the group and each
  bullet's fabrication check would lose its own retry. Quality risk; not worth it without an eval.
- **Lower reasoning effort.** Most agents already run at "low". Going lower needs a live comparison.
- **Dropping `whyTheyAsk` or `frame`.** Both are read on the card before an answer is drafted, and the frame costs
  nothing extra once the set exists.
