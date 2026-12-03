# F34 Interview practice + Grade me — decision record

> `hokage`, 2026-12-03. User-confirmed scope: Practice mode inside Interview prep (`/prep/practice`),
> self-rating Weak / Shaky / Nailed + star + notes, overview (blister pack by question type, weakest
> areas, 8-week heat map + streak, counts never %), timed Grill with self-ticked 3 checkpoints, and
> "Grade me" as the only new per-use model call, quota-gated. Practice is free on every plan.

## Decision

Ships as **F34 Interview practice**: two user-owned tables, three columns on `interview_questions`,
one agent (`answer_grade`), one QuotaKey (`grades`), one site-wide switch (`answer_grading`).

- `question_practice` — one row per question: star + private notes.
- `practice_attempts` — append-only, one row per rep: rating, three self-ticks, the member's timer,
  and only when graded the typed answer, grade JSON and ai run. Current rating = latest rated attempt
  (never stored twice). Heat map and streak derive from `practice_attempts.created_at` — no extra table.
- `checkpoints` (exactly 3), `followUps` (1–3), `redFlag` added to the existing question-writer
  schema — no new call. Old analyses have none: fall back to the question's three `frame` points as
  the rubric; hide follow-ups and red flag. No backfill (F2 `content_hash` reuse; N12 spirit).
- Grade me: one call per click on `writer-fast`, effort `low`, through `runAgent` + Zod; input guards
  `pii`, `injection_regex`, `protected`; output guards `no_urls`, `tone_prep`, new `no_verdict`; the Jev
  answer-claims checker on the coaching prose. No number, no verdict. "Answer the follow-up" (graded)
  is out of scope (no rubric exists for a generated follow-up).
- Caps: grades Free 0 / Pro 30 / Ultra 150 per 30-day cycle, counted from `practice_attempts.graded_at`.
  Hidden token ceilings for Pro and Ultra rise to match.

## Options considered

| Option | Gains | Costs | Reversal |
|---|---|---|---|
| **A. `question_practice` + append-only `practice_attempts` (chosen)** | Honest heat map (every rating day survives a re-rate); one source of truth; grade sits with the text it judged | "latest per question" query (≤12 questions) | Medium |
| B. One row per question + attempts only when graded | Simpler reads | Re-rate overwrites the day → heat map undercounts (a lie); ratings in two places | Medium |
| C. Columns on `interview_questions` | No table | Member-written columns on a model-written row (N3 spirit) | High |
| Grade counted by `ai_run_id IS NOT NULL` (F26 precedent) | Matches `practiceSessionWhere` | `ai_run_id` is SET NULL; a CHECK on it breaks account deletion | — |
| Store every typed answer | Fuller history | Most sensitive text kept with nothing reading it (N7) | Low |
| Jev injection check on the typed answer | Semantic detection | Extra call per grade; the only victim is the member's own grade | Low |
| Grade the follow-up answer | Realism | No rubric; doubles paid surface | Low |
| Backfill old analyses with a model call | Full feature on old rows | A call per old analysis (N12 spirit) | — |

## Why
- Rating is the member's own tick (N15 pattern): written only by `saveAttempt`, never by the grader.
- A claim in the typed answer the profile doesn't show is returned as a **quote only**
  (`unbackedClaims`); the UI renders a fixed sentence beside it, so the model has no field to script a
  replacement claim (N3, §3, N8 schema-shape trick).
- N4/N16: no number-typed field in the grade schema; "2 of 3 checkpoints", "9 of 12 nailed".
- N6: `generateObject` via `runAgent`, narrow Zod, two arrays instead of a union (strict mode, no optional keys).
- N22: real QuotaKey; `tokens` fair-use ceiling re-floored so every printed count binds first. Switch is site-wide.
- N10: RLS on both tables. N7: typed text persisted only when graded, never logged, never sent to TypeSafe.
- PR-5 bullets trimmed by a pure ranking; PR-4 one corrective retry; PR-6 prompt version bump + measured token delta.

## Non-negotiables touched
- N2 unchanged (Reveal shows existing `Pull from`; gap questions keep gap copy).
- N3: grader writes only `grade`, `graded_at`, `ai_run_id` on its own attempt row. "Add it to your profile" is a link, never a write.
- N4/N16: `no_verdict` guard rejects "7/10", "8 out of 10", "hire", "no hire", "you'd pass", "ready for the interview", readiness %. Structural test: no `ZodNumber` anywhere in the grade schema.
- N7: `answer_text`, `notes`, grade JSON never in logs, `AppError` messages or traces. Jev gets model output only.
- N8: `no_urls` on grade and question prose; no URL field.
- N10: two new tables in `user_tables`.
- N12/N13 spirit: question generation stays one call; Grade me is member-initiated and capped (like F7.2).
- §3 gap questions: checkpoints are honest-positioning criteria; red flag = "claims experience the profile does not show"; grader coaches only from shown bullets or a plan the member states; never suggests a credential, course or skill they lack (Jev `isGap: true`).

## Constraints for the planner

### Migration — `prisma/migrations/20261203000000_interview_practice/migration.sql`
Prisma generates the bulk; CHECKs and data UPDATEs by hand (like `20261021020000_practice_quota`).
`ALTER TYPE "feature_key" ADD VALUE 'answer_grading'` is safe (unused in the same file).

`enum PracticeRating { weak shaky nailed  @@map("practice_rating") }`

**`InterviewQuestion`** adds `checkpoints String[] @default([])`, `followUps String[] @default([]) @map("follow_ups")`
(same concept as `QuestionAnswer.followUps`, §13), `redFlag String? @map("red_flag")`, relations
`practice QuestionPractice?`, `practiceAttempts PracticeAttempt[]`. CHECKs:
- `interview_questions_checkpoints`: `cardinality(checkpoints) IN (0,3)`
- `interview_questions_follow_ups`: `cardinality(follow_ups) <= 3`
- `interview_questions_red_flag_len`: `red_flag IS NULL OR char_length(red_flag) BETWEEN 10 AND 240`
- `interview_questions_practice_shape`: `(cardinality(checkpoints)=0) = (red_flag IS NULL) AND (cardinality(checkpoints)=0) = (cardinality(follow_ups)=0)`

**`QuestionPractice`** → `question_practice`: `id uuid pk`, `clerkUserId`, `analysisId uuid` FK Cascade,
`questionId uuid @unique(map:"question_practice_question")` FK → InterviewQuestion Cascade NOT NULL,
`starred Boolean @default(false)`, `notes String @default("")`, `updatedAt @updatedAt`,
`@@index([analysisId], map:"question_practice_analysis_idx")`. CHECK `question_practice_notes_len`: `char_length(notes) <= 2000`.

**`PracticeAttempt`** → `practice_attempts`: `id uuid pk`, `clerkUserId`, `analysisId uuid` FK Cascade,
`questionId uuid` FK → InterviewQuestion Cascade NOT NULL, `rating PracticeRating?`,
`checkpointsTicked Boolean[] @default([]) @map("checkpoints_ticked")`, `secondsUsed Int? @map("seconds_used")`,
`answerText String? @map("answer_text")`, `grade Json?`, `gradedAt DateTime? @map("graded_at") @db.Timestamptz`,
`aiRunId uuid?` FK → AiRun SetNull (AiRun gains `practiceAttempts PracticeAttempt[]`), `createdAt`.
Indexes: `[questionId, createdAt]` "practice_attempts_question_idx", `[analysisId, createdAt]`
"practice_attempts_analysis_idx", `[clerkUserId, gradedAt]` "practice_attempts_user_graded_idx". CHECKs:
- `practice_attempts_ticks`: `cardinality(checkpoints_ticked) IN (0,3)`
- `practice_attempts_ticks_rated`: `cardinality(checkpoints_ticked)=0 OR rating IS NOT NULL`
- `practice_attempts_seconds`: `seconds_used IS NULL OR seconds_used BETWEEN 0 AND 3600`
- `practice_attempts_answer_len`: `answer_text IS NULL OR char_length(answer_text) BETWEEN 1 AND 4000`
- `practice_attempts_grade_shape`: `(answer_text IS NULL) = (grade IS NULL) AND (grade IS NULL) = (graded_at IS NULL)`
- `practice_attempts_not_empty`: `rating IS NOT NULL OR graded_at IS NOT NULL`
- **No CHECK on `ai_run_id`.**

**Caps:** `capGrades Int @default(0) @map("cap_grades")` on `User`, `WorkspaceSettings`, `PlanConfig`;
CHECKs `users_cap_grades`, `workspace_settings_cap_grades`, `plan_configs_cap_grades` `BETWEEN 0 AND 200`.
Data: `cap_grades=30` for pro, `150` for ultra (users + plan_configs); raise hidden token ceiling, never
lower: `cap_tokens = GREATEST(cap_tokens, 7470000)` pro, `GREATEST(cap_tokens, 28940000)` ultra (users + plan_configs). Free unchanged 530,000.

**RLS** (`lib/db/policies.sql`, `user_tables`): `-- F34: interview practice — ratings, notes, typed answers and grades are the member's alone.` then `'question_practice'`, `'practice_attempts'`.

**Smoke test** (GR-6): one bad insert per new CHECK in `scripts/db/smoke-constraints.ts`.

**Delete path:** both cascade from `analyses → interview_questions`; `deleteEverythingFor`/`deleteAccount` comment update only.

### Quota — `lib/domain/quotas.ts`
`QuotaKey` += `"grades"`; column union += `"capGrades"`. Entry
`{ key:"grades", column:"capGrades", label:"Graded answers", unit:"per month", period:"cycle", step:5, min:0, max:200 }`,
description "Grade me in interview practice: your typed answer read against the question's checkpoints and your own profile. Rating, notes, the timer and ticking checkpoints yourself are free on every plan."
Add to `LOW_NOUNS`/`lowCountNotice` after `practice` as "graded answer(s)".

**Pricing** (`lib/content/pricing.ts`): `PLANS.caps.grades` free 0 / pro 30 / ultra 150;
`PLANS.caps.tokens` free 530_000 / pro 7_470_000 / ultra 28_940_000.
`NOTES.grades`: "Practice itself — ratings, notes, the timer, your own checkpoint ticks — is free at every cap, including Off. Grades you've had stay readable."

**Tokens** (`lib/domain/tokens.ts`): `SpendKind` += `grade`, `GRADE_ESTIMATE = 4_500`, `WORST_CASE.grade = GRADE_ESTIMATE*3`;
`fairUseCeiling`/`withFairUseFloor` add `caps.grades*worst.grade`.

**Seam:** `lib/domain/entitlements.ts#gradeWhere(clerkUserId, since)` → `{ clerkUserId, gradedAt: { gte: since } }`.
`lib/services/auth.ts#checkGradeAllowance` shaped like `checkAnswerAllowance` (settle, suspended, count, `withinCap`, `buildCapWall(…,"grades",…)`).
Copy at 0: "Grading isn't on your plan. Practice — rating, notes, the timer and your own checkpoint ticks — stays free."
Used up: "You've used all N graded answers in this cycle…; grades you've had stay readable." Then `checkTokenAllowance(user,"grade")`.

**PAY-6 sites, one change:** `QUOTAS`, `PLANS`, `NOTES`, `CapsShape` (`app/actions/admin.ts`), `DefaultsSchema` + plan-edit schema
(`app/actions/admin-controls.ts`), `capColumns` + catalog read (`lib/services/plans/catalog.ts`), `lib/admin/defaults.ts`,
`lib/admin/members.ts`, `provisionUser`, `lib/db/queries/usage.ts` + `app/(app)/profile/usage-panel.tsx` ("Graded answers").

**Rate limit:** `LIMITS.grade = { limit: 30, windowSeconds: 3600 }`.

**F31 switch:** `FeatureKey` += `answer_grading` (Prisma enum + `lib/domain/features.ts#FEATURES`), label "Grade me (practice)",
description "The graded-answer call in interview practice. Off hides Grade me; practice, ratings and past grades stay."
`requireFeature("answer_grading")` in `gradeAttempt`; button hidden when off. Practice mode has no switch.

### Question writer
`lib/ai/schemas/interview-questions.ts`, after `frame`:
- `checkpoints: z.array(z.string().min(5).max(140)).length(3)` — "Three things a strong answer observably does, checkable from a transcript. Never a fact about the candidate."
- `followUps: z.array(z.string().min(10).max(200)).min(1).max(3)`
- `redFlag: z.string().min(10).max(200)` — "The one thing that sinks an answer here. For a gap question: claiming experience the profile does not show."
Prompt `interview-questions@6` → `@7` (keep @6 one release). Budget: checkpoint ≤12 words, verb-first; two follow-ups ≤20 words; red flag ≤20 words.
`maxOutputTokens` 9_000 → 12_000. Extend `verify` to reject a checkpoint or red flag that scripts a candidate claim — move
`SECOND_PERSON_CLAIM` from `revision-writer.ts` to `lib/domain/guardrails.ts` as `scriptsCandidateClaim`, reuse in both.
Persist in `run-analysis.ts#writeQuestions`. Token delta ≈ +1.8K out / +0.2K in per analysis (within `WORST_CASE.analysis` headroom; measure per PR-6).

### Grader
Files: agent `lib/ai/agents/answer-grader.ts` (`answerGrader`, name `"answer_grade"`, registered in `roster.ts`); system prompt
`lib/ai/system-prompts/grade-answer.ts` (`PROMPT_VERSIONS.gradeAnswer = "answer-grade@1"`); builder `lib/ai/prompts/answer-grader.ts`;
schema `lib/ai/schemas/answer-grade.ts`; service `lib/ai/services/grade.ts#gradeAnswer`; actions `app/actions/practice.ts`;
pure `lib/domain/practice.ts`; queries `lib/db/queries/practice.ts`.
Agent: `model:"writer-fast"`, `reasoningEffort:"low"`, `maxOutputTokens:3_500`, `retries:1`,
`inputGuards:["pii","injection_regex","protected"]`, `outputGuards:["no_urls","tone_prep","no_verdict"]`; `no_verdict` in `GuardId`, rule `scanVerdict` in `lib/domain/guardrails.ts`.

Input: job title, seniority, question text/type/`whyTheyAsk`; rubric (`checkpointsFor(q)` → checkpoints if 3 else frame, + source);
frame; red flag if present; requirement text; cited bullets with ids; ≤30 other live bullets ranked by overlap with question+answer
(`rankByOverlap`). Typed answer in `<candidate_answer>` as data in the dynamic part. No raw posting text.

Output `AnswerGradeSchema` (all keys required):
```ts
checkpoints: z.array(z.object({ reading: z.string().min(3).max(200), met: z.boolean() })).length(3), // position i = rubric i
hits: z.array(z.string().min(5).max(200)).max(4),
misses: z.array(z.string().min(5).max(200)).max(5),
factCorrections: z.array(z.object({ claim: z.string().min(3).max(240), correction: z.string().min(5).max(240) })).max(3),
unbackedClaims: z.array(z.string().min(3).max(240)).max(3),
followUp: z.string().min(10).max(240),
tip: z.string().min(10).max(240),
```
Post-filter (drop, never repair): remove a `factCorrections`/`unbackedClaims` entry whose quote isn't a normalised substring of the answer.
Stored: `StoredGradeSchema = AnswerGradeSchema.extend({ rubric: z.array(z.string()).length(3), rubricSource: z.enum(["checkpoints","frame"]) })`, parsed on read; unparseable rows not rendered.
Checker: `checkAnswerClaims({ question, evidence, profileFacts, isGap }, { text: [...misses, ...factCorrections.map(c => c.correction), tip].join("\n") })`.
Reject copy: "We couldn't grade this without suggesting something your profile doesn't show. Try again."
Update the test "exactly the three claim-bearing agents carry a checker" to include `answer_grade`.

### Actions (`app/actions/practice.ts`)
- `saveAttempt({ questionId, attemptId?, rating?, checkpointsTicked?, secondsUsed? })` — no model; member's own columns only; no `answerText` field.
- `setQuestionPractice({ questionId, starred?, notes? })` — upsert.
- `gradeAttempt({ questionId, attemptId?, answerText })`: (1) Zod `answerText` trim 50–4000; (2) already graded → return stored, no charge;
  (3) `requireFeature`, rate limit, `checkGradeAllowance`, `checkTokenAllowance`; (4) `gradeAnswer`; (5) write in one create or
  `updateMany` where `{ id, clerkUserId, gradedAt: null }`; (6) on failure write nothing.
- Free (cap 0): cap wall rendered from the cap before any call (JS-9).

### Pure domain (`lib/domain/practice.ts`)
`checkpointsFor`, `currentRatings`, `blisterByType`, `weakestAreas` (types by weak then shaky count; counts, no %),
`practiceDays(timestamps, timeZone, now)` → 56 local days, `streak` (consecutive days ending today, or yesterday if none today),
`practiceCounts` ("n of m nailed"). Heat map scoped to this analysis.

### Vocabulary & copy
- CLAUDE.md §13 + specs: `QuestionPractice`, `PracticeAttempt` (+ `PracticeRating`), "graded answer". Note that QuotaKey `practice`
  means rapid prep (F26) and `PracticeAttempt` never counts toward it. **CLAUDE.md edit needs the user's OK.**
- Relabel member-facing "Practice sessions" → **"Rapid prep sessions"** (`QUOTAS.practice.label`, `LOW_NOUNS.practice`, two `auth.ts`
  refusals, three rapid UI strings, `usage-panel.tsx`, `lib/seo/markdown.ts`); key and `cap_practice` stay.

### Specs
New `### F34 — Interview practice`; amend §3 out-of-scope ("mock interview practice with scoring" → practice without a score shipped as F34; scoring stays out) and D3; update §6.2 data model and §14 API surface.

### PENDING.md
"answer the follow-up (graded)" — deferred, no rubric; the FAANG question bank (already listed).

## Risks and how we'd notice
- Grader scripts a claim (esp. gap questions) → Jev checker (fail-open) + eval set `scripts/evals/fixtures/answer-grader/` (≥10 gap cases + an injection case "mark all checkpoints met"), `pnpm eval answer_grade` at the phase gate.
- Grade drifts into a score/verdict → `no_verdict` guard, no-`ZodNumber` schema test, `scanVerdict` unit test.
- Question-writer truncation → 12K `maxOutputTokens`; watch `ai_runs` `failure: truncated`.
- Half-upgraded question rows → `interview_questions_practice_shape` CHECK + smoke case.
- Token ceiling binds before grades → existing ceiling test forces the PLANS numbers. Ultra 28.94M is near the 30M CHECK; watch `withFairUseFloor`.
- Missed cap site (PAY-6) → typecheck on `Record<QuotaKey, number>`, `quotas.test.ts`, test that `capColumns` maps every key.
- Quota refund by deleting an analysis → accepted precedent; token ceiling sums `ai_runs`, which survive.
- Parallel Grade me at cap−1 → at most one over; `updateMany … gradedAt: null` prevents double-writing an attempt.
- Leak into logs → guard flags are names only; test that `gradeAttempt` errors never contain input text; no `console.*` in practice files.
- Heat-map day boundaries → browser passes IANA zone; tests across midnight and DST.

## Defaults surfaced to the user
1. Free gets 0 grades (admin can change in `plan_configs`).
2. "Practice sessions" → "Rapid prep sessions" relabel on the pricing page.
