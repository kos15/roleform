# Lazy Prep and Learning — Implementation Plan

> Decision by `hokage` (the architect's record, 2026-12-15: lazy stages, outcome markers, the claim reuses `running_at`, the trigger is client-only, metering, question quality). Planned by `shikamaru`. `kakashi` runs each task, `neji` reviews it and `jiraiya` commits it (CLAUDE.md §16).

**Goal:** an analysis run stops at the résumés (stages ①–③). Interview questions (④) and the learning plan (⑤) are drawn the first time the member opens the Prep or Learning tab. No model call happens for a tab nobody opens. The questions become real scenarios — technical and system-design ones especially — written on a more capable model.

**Architecture:** `executeAnalysis` loses ④⑤. New `lib/services/pipeline/lazy-stages.ts#runLazyStage` claims `analyses.running_at` atomically, so the existing `backgroundRunning` poller, `SectionPending` and the `rebuildWithConfirmedSkills` lock keep working unchanged. Each generator is idempotent on rows and records its outcome in two new marker columns per stage. The existing streaming route starts a stage via `POST /api/analyze/[id]?stage=prep|learning[&retry=1]`, with the work under `after()` and `maxDuration` 300. Only a client effect in `components/lazy-stage.tsx` calls it, and only the Prep and Learning tabs render that component.

## Global constraints
- **N2, N3, N6, N7:** unchanged. Logs carry the stage, the error name and the Prisma code only.
- **N12:** a learning run still makes exactly one `synthesise_learning_plan` call. Ensuring prep inside the learning claim is a different agent.
- **N13:** the roadmap and the context rail never trigger a model call; they link to the tab.
- **N22:** no new `QuotaKey`. The analysis was already charged through `capAnalyses`; prep and learning are metered `SpendKind`s only.
- **§11:** every behaviour change starts with a failing test. Constraints are CHECKs, not runtime checks.
- **§13 vocabulary:** `InterviewQuestion`, `LearningPlan`, `SkillGap`, `Analysis`. No new nouns.
- **N9:** new UI uses only the `.btn`, `EmptyState`, `SectionPending` and `Card` DS classes and tokens.
- **Do not touch:**
  - `app/(app)/analysis/[id]/preview/*` and `app/(app)/analysis/[id]/results-header.tsx` (another task).
  - Stage ③ (role-batched tailoring plan) and stage ① (JD-cache plan) of `run-analysis.ts`. Your `run-analysis.ts` edits are only the ones Task 5 lists. Leave `skillIdByName`, `resolveSkillIds`, `profileSkillNames` and the `import type` line as they are.
- **Every task ends green:**
  - `pnpm vitest run --maxWorkers=2` (baseline 65 files / 704 tests; plain `pnpm test` OOMs here).
  - `pnpm -s typecheck`.
  - `pnpm exec tsc -p tsconfig.scripts.json --noEmit` shows only the 4 pre-existing errors: `lib/drill/db-browser.ts`, `lib/services/extract/text.ts` ×2, `scripts/ops/app-icons.ts`.
- **Never** run `prisma migrate dev`, `migrate deploy`, `db push` or `db execute`, the build, or anything against a database or the network. `pnpm db:generate` is fine; it needs no database.

## Rulings
1. **Precedence** in `lazyStageState`: `generated` > `failed` > `running` > `not_started`. `running` means status `ready` plus a live `runningAt` (the same rule as `backgroundRunning`).
2. **Claim WHERE:** `id`, `clerkUserId`, `status: "ready"`, `<stage>GeneratedAt: null`, `<stage>FailedAt: null` (dropped when `retry`), and `OR [runningAt null, runningAt < now − RUN_LOCK_STALE_MS]`.
   - **SET:** `runningAt: now`, plus `<stage>FailedAt: null` when `retry`.
3. **Loser:** a lost claim returns `{ outcome: "following" }`. The client polls through the layout's `BackgroundRefresh`, which mounts because `runningAt` is live; the server does not hold a follower open.
4. **Zero usable questions** after the post-model drop is a prep failure, not an empty tab.
5. **Profile-skill ids** for learning are read from this analysis's own `jd_requirements.skill` rows. `resolveSkillIds` in `run-analysis.ts` is private and stays put.
6. **The route checks the meter** with `checkTokenAllowance(userId, stage, lazyStageEstimate(stage, prepSettled))`. Learning carries prep's estimate while prep is unsettled.
7. **Practice sub-route:** keeps `redirect(/prep)` when there are no questions. That lands on the Prep tab, which triggers. No new trigger site.
8. **Migration timestamp:** `20261215000000`. The JD-cache plan must use a different timestamp.

---

### Task 1: Outcome markers on `analyses`

**Files**
- Modify: `prisma/schema.prisma` (model `Analysis`, after `runningAt`), `scripts/db/smoke-constraints.ts`.
- Create: `prisma/migrations/20261215000000_lazy_prep_learning/migration.sql`, `tests/structure/lazy-stage-schema.test.ts`.

**Produces:** four nullable `DateTime? … @db.Timestamptz` fields, under a `///` comment that says why markers exist (a zero-gap posting writes no plan row) and that the claim is `runningAt`:
- `prepGeneratedAt` `@map("prep_generated_at")`
- `prepFailedAt` `@map("prep_failed_at")`
- `learningGeneratedAt` `@map("learning_generated_at")`
- `learningFailedAt` `@map("learning_failed_at")`

- [ ] **Step 1 — failing test.** `tests/structure/lazy-stage-schema.test.ts` (style of `catalog-sync-schema.test.ts`, using `sourceOf`):
```ts
const MIG = "prisma/migrations/20261215000000_lazy_prep_learning/migration.sql";
const analysis = /^model Analysis \{[\s\S]*?^\}/m.exec(sourceOf("prisma/schema.prisma"))![0];
it("Analysis carries one generated and one failed marker per lazy stage", () => {
  for (const [f, c] of [["prepGeneratedAt","prep_generated_at"],["prepFailedAt","prep_failed_at"],["learningGeneratedAt","learning_generated_at"],["learningFailedAt","learning_failed_at"]])
    expect(analysis).toMatch(new RegExp(`${f}\\s+DateTime\\?\\s+@map\\("${c}"\\)\\s+@db\\.Timestamptz`));
});
it("the migration adds the columns, the one-outcome CHECKs and the backfill", () => {
  const sql = sourceOf(MIG);
  for (const c of ["prep_generated_at","prep_failed_at","learning_generated_at","learning_failed_at"]) expect(sql).toMatch(new RegExp(`ADD COLUMN\\s+"${c}" TIMESTAMPTZ`));
  expect(sql).toContain(`ALTER TABLE "analyses" ADD CONSTRAINT "analyses_prep_one_outcome" CHECK ("prep_generated_at" IS NULL OR "prep_failed_at" IS NULL);`);
  expect(sql).toContain(`ALTER TABLE "analyses" ADD CONSTRAINT "analyses_learning_one_outcome" CHECK ("learning_generated_at" IS NULL OR "learning_failed_at" IS NULL);`);
  expect(sql).toMatch(/UPDATE "analyses" a SET "prep_generated_at" = a\."created_at"\s+WHERE EXISTS \(SELECT 1 FROM "interview_questions" q WHERE q\."analysis_id" = a\."id"\);/);
  expect(sql).toMatch(/UPDATE "analyses" a SET "learning_generated_at" = a\."created_at"\s+WHERE EXISTS \(SELECT 1 FROM "learning_plans" p WHERE p\."analysis_id" = a\."id"\);/);
  expect(sql).toMatch(/UPDATE "analyses" a SET "prep_failed_at" = now\(\)\s+WHERE a\."status" = 'ready'\s+AND NOT EXISTS \(SELECT 1 FROM "interview_questions" q WHERE q\."analysis_id" = a\."id"\);/);
  expect(sql).not.toMatch(/SET "learning_failed_at"/);
});
it("the smoke test tries one bad insert per new CHECK", () => {
  const smoke = sourceOf("scripts/db/smoke-constraints.ts");
  for (const c of ["analyses_prep_one_outcome","analyses_learning_one_outcome"]) expect(smoke).toContain(c);
});
```
- [ ] **Step 2.** Run `pnpm vitest run tests/structure/lazy-stage-schema.test.ts` → FAIL. Expect the regex mismatch on `Analysis`, then ENOENT on the migration.
- [ ] **Step 3 — implement.**
  1. Add the four fields to the schema.
  2. Copy the HEAD schema to a scratch file outside the repo: `git show HEAD:prisma/schema.prisma > <scratch>/schema.before.prisma`.
  3. `mkdir -p prisma/migrations/20261215000000_lazy_prep_learning`.
  4. `./node_modules/.bin/prisma migrate diff --from-schema <scratch>/schema.before.prisma --to-schema prisma/schema.prisma --script -o prisma/migrations/20261215000000_lazy_prep_learning/migration.sql`.
  5. Check the output: expect exactly one `ALTER TABLE "analyses" ADD COLUMN …` statement with the four columns. Anything else: STOP and report (another plan's schema change would show up here).
  6. Prepend a header comment in the catalog_syncs style: generated by `migrate diff` because there is no non-production DB; CHECKs and backfill are hand-added (CLAUDE.md §13); no RLS change, since `analyses` already has it.
  7. Append the two CHECKs exactly as the test reads them.
  8. Append the backfill, with a comment in the style of `20260813140000_raise_existing_resume_caps`:
     - questions exist → `prep_generated_at = created_at`;
     - a plan exists → `learning_generated_at = created_at`;
     - `ready` with zero questions → `prep_failed_at = now()`: they keep today's "Generate the questions" button, so nobody is billed by surprise;
     - no-plan analyses stay null on purpose: zero-gap ones settle free on first open, because `build-plan.ts` returns before the model call.
  9. `smoke-constraints.ts`: add item 8 to the header list, then two `expectRejection(..., "23514")` cases after "analysis queued while already ready", seeding `${SEED_USER}` plus a profile in the same way.
     - Profile ids: `00000000-0000-4000-8000-00000000fee1` and `…fee2`.
     - Inserts: an analysis `status 'ready'` with both `prep_generated_at, prep_failed_at` = `now()`, and the learning pair the same.
     - Names: `"analysis with prep both generated and failed (analyses_prep_one_outcome)"` and the learning equivalent, rule `"F7"` / `"F8"`.
  10. Run `pnpm db:generate`.
- [ ] **Step 4.** The test passes; then the three green commands.
- [ ] **Step 5.** Hand to jiraiya: `feat(db): analyses prep/learning outcome markers with one-outcome CHECKs and backfill`.

### Task 2: Pure lazy-stage state

**Files**
- Create: `lib/domain/lazy-stages.ts`, `tests/domain/lazy-stages.test.ts`.
- Modify: `lib/services/pipeline/background.ts`.

**Produces** in `lib/domain/lazy-stages.ts`. It is pure and imports nothing.
```ts
export const LAZY_STAGES = ["prep", "learning"] as const;
export type LazyStage = (typeof LAZY_STAGES)[number];
export type LazyStageState = "generated" | "failed" | "running" | "not_started";
export interface LazyStageMarkers {
  status: string; runningAt: Date | null;
  prepGeneratedAt: Date | null; prepFailedAt: Date | null;
  learningGeneratedAt: Date | null; learningFailedAt: Date | null;
}
export function parseLazyStage(raw: string | null): LazyStage | null;            // exact "prep" | "learning", else null
export function lazyStageState(row: LazyStageMarkers, stage: LazyStage, now: number, staleMs: number): LazyStageState; // Ruling 1
export function stageSettled(row: LazyStageMarkers, stage: LazyStage): boolean; // generated or failed
export function stagesSettled(row: LazyStageMarkers): boolean;                  // both stages settled
export function lazyStageUrl(analysisId: string, stage: LazyStage, retry: boolean): string;
// `/api/analyze/${analysisId}?stage=${stage}` + (retry ? "&retry=1" : "")
```
**Produces** in `background.ts`. Update its docblock: the claim is now held by a lazy stage, not by ④⑤ finishing behind the run.
```ts
export function lazyStageStateOf(row: LazyStageMarkers, stage: LazyStage): LazyStageState; // lazyStageState(row, stage, Date.now(), RUN_LOCK_STALE_MS)
```

- [ ] **Step 1 — failing tests.** Fix `NOW = Date.parse("2026-12-15T10:00:00Z")`, `STALE = 360_000`, `base` = status `"ready"` and all five dates null.
  - `lazyStageState({...base, prepGeneratedAt: new Date(), runningAt: new Date(NOW)}, "prep", NOW, STALE)` → `"generated"`.
  - `{...base, prepFailedAt: new Date(), runningAt: new Date(NOW - 1000)}` → `"failed"`.
  - `{...base, runningAt: new Date(NOW - 1000)}` → `"running"` for `"prep"` and for `"learning"`.
  - `{...base, runningAt: new Date(NOW - STALE - 1)}` → `"not_started"`.
  - `{...base, status: "parsing", runningAt: new Date(NOW)}` → `"not_started"`.
  - `base` → `"not_started"`.
  - `stagesSettled({...base, prepFailedAt: d, learningGeneratedAt: d})` → `true`; `stagesSettled({...base, prepGeneratedAt: d})` → `false`.
  - `parseLazyStage`: `"prep"` → `"prep"`, `"learning"` → `"learning"`; `"Prep"`, `""` and `null` → `null`.
  - `lazyStageUrl("a1","prep",false)` → `"/api/analyze/a1?stage=prep"`; `lazyStageUrl("a1","learning",true)` → `"/api/analyze/a1?stage=learning&retry=1"`.
- [ ] **Step 2.** `pnpm vitest run tests/domain/lazy-stages.test.ts` → FAIL (cannot resolve `@/lib/domain/lazy-stages`).
- [ ] **Step 3.** Implement both files.
- [ ] **Step 4.** PASS, then green.
- [ ] **Step 5.** `feat(domain): pure lazy-stage state for prep and learning`.

### Task 3: Meter prep and learning

**Files:** modify `lib/domain/tokens.ts`, `lib/services/auth.ts`, `tests/domain/quotas.test.ts`; create `tests/domain/tokens.test.ts`.

**Produces**
```ts
export const TOKEN_STAGES: TokenStage[]  // the three run stages; "Preparing questions and courses" removed → RUN_ESTIMATE 16_800
/** PROVISIONAL until `pnpm tokens:calibrate` measures interview_questions on writer-deep. */
export const LAZY_ESTIMATES = { prep: 6_000, learning: 2_400 } as const;
export type SpendKind = "analysis" | "answer" | "grade" | "prep" | "learning" | keyof typeof DRILL_ESTIMATES;
// SPEND.prep     = { estimate: LAZY_ESTIMATES.prep,     label: "your interview questions", noun: "Interview prep" }
// SPEND.learning = { estimate: LAZY_ESTIMATES.learning, label: "your learning plan",       noun: "A learning plan" }
// WORST_CASE.prep = SPEND.prep.estimate * 3; WORST_CASE.learning = SPEND.learning.estimate * 3
//   comment: never enters fairUseCeiling — both are inside WORST_CASE.analysis
export function lazyStageEstimate(stage: "prep" | "learning", prepSettled: boolean): number;
//   prep → SPEND.prep.estimate; learning → SPEND.learning.estimate, plus SPEND.prep.estimate when !prepSettled
export function shortfall(balance: TokenBalance, kind: SpendKind, estimate: number = SPEND[kind].estimate): number;
export function headroomFor(kind: SpendKind, bonusHeadroom: number): number;   // analysis | prep | learning → bonusHeadroom
// auth.ts:
export async function checkTokenAllowance(clerkUserId: string, kind: SpendKind, estimate: number = SPEND[kind].estimate): Promise<Result<null>>
//   passes `estimate` to `shortfall`
```

- [ ] **Step 1 — failing tests** in `tests/domain/tokens.test.ts`:
```ts
expect(TOKEN_STAGES.map((s) => s.stage)).toEqual(["Reading the posting", "Matching against your profile", "Rewriting your résumé"]);
expect(RUN_ESTIMATE).toBe(16_800);
expect(SPEND.prep).toEqual({ estimate: 6_000, label: "your interview questions", noun: "Interview prep" });
expect(SPEND.learning).toEqual({ estimate: 2_400, label: "your learning plan", noun: "A learning plan" });
expect([WORST_CASE.prep, WORST_CASE.learning]).toEqual([18_000, 7_200]);
expect([lazyStageEstimate("prep", false), lazyStageEstimate("prep", true), lazyStageEstimate("learning", true), lazyStageEstimate("learning", false)]).toEqual([6_000, 6_000, 2_400, 8_400]);
const b = tokenBalance({ allowance: 10_000, topups: 0, used: 5_000 });
expect(shortfall(b, "learning", 8_400)).toBe(3_400); expect(shortfall(b, "learning")).toBe(0);
```
  In `quotas.test.ts`, rename the M3 headroom test to "a pack's headroom lifts the ceiling for an analysis and its two later stages" and add `headroomFor("prep", 120_000) === 120_000` and `headroomFor("learning", 120_000) === 120_000`. Keep the `answer` and `challenge` lines at 0.
- [ ] **Step 2.** `pnpm vitest run tests/domain/tokens.test.ts tests/domain/quotas.test.ts` → FAIL (`lazyStageEstimate` is not exported; `SPEND.prep` is undefined).
- [ ] **Step 3.** Implement. Update the `headroomFor` docblock: prep and learning are part of the analysis the pack paid for, drawn later.
- [ ] **Step 4.** PASS, then green. `token-copy.test.ts` must stay green: the new labels contain no "token".
- [ ] **Step 5.** `feat(tokens): meter prep and learning as their own spend kinds`.

### Task 4: `runLazyStage`

**Files:** create `lib/services/pipeline/lazy-stages.ts` and `tests/services/pipeline/lazy-stages.test.ts`.

**Consumes:** `db`; `getRequirements`, `getCoverage`, `getProfileById` (`lib/db/queries/analysis`); `getBullets`, `toDomainBullets` (`lib/db/queries/profile`); `generateQuestions`; `buildLearningPlan`; `scoreAnalysis`; `rankBullets`; `toQuestionRows`; `RUN_LOCK_STALE_MS` (`./background`).

**Produces** (`import "server-only"`):
```ts
export type LazyStageResult = "generated" | "failed";
export type LazyStageStart = { outcome: "following" } | { outcome: "started"; done: Promise<LazyStageResult> };
export async function runLazyStage(args: { clerkUserId: string; analysisId: string; stage: LazyStage; retry?: boolean }): Promise<LazyStageStart>;
```

**Algorithm**
- **Claim.** One `db.analysis.updateMany` per Ruling 2. Build WHERE and SET with explicit per-stage object literals typed `Prisma.AnalysisWhereInput` / `Prisma.AnalysisUpdateManyMutationInput` (`import type { Prisma } from "@/lib/generated/prisma/client"`); no computed keys. `count === 0` → `{ outcome: "following" }`.
- **Otherwise** return `{ outcome: "started", done }`, where `done` is a promise that never rejects:
  1. Read the row with `db.analysis.findFirst({ where: { id, clerkUserId } })`.
  2. Load the context: profile, `getBullets` → `toDomainBullets`, requirements, coverage, `scored = scoreAnalysis(...)`, `profileSkillNames = resume.skills.map(s => s.name)`.
  3. `skillIdByName` comes from `db.jdRequirement.findMany({ where: { clerkUserId, analysisId, skillId: { not: null } }, select: { skill: { select: { id: true, name: true } } } })`.
  4. **prep:** `settlePrep`.
  5. **learning:** if the row's `prepGeneratedAt` and `prepFailedAt` are both null, `settlePrep` first; then `settleLearning`.
  6. **`finally`:** release with `updateMany({ where: { id, clerkUserId }, data: { runningAt: null } })`, wrapped in try/catch.
  7. A missing row or profile marks the stage failed.
- **`settlePrep`**
  - If `db.interviewQuestion.count({ where: { clerkUserId, analysisId } }) > 0`, mark generated with no call.
  - Otherwise `writeQuestions` — the `run-analysis.ts` code moved here with `MAX_QUESTION_BULLETS = 40`, returning the number of rows written.
  - It throws on `!result.ok`; 0 rows means failed (Ruling 4).
  - Marker writes: generated `{ prepGeneratedAt: now, prepFailedAt: null }`, failed `{ prepFailedAt: now }`, both via `updateMany({ where: { id, clerkUserId } })`.
- **`settleLearning`**
  - If `db.learningPlan.findFirst({ where: { clerkUserId, analysisId }, select: { id: true } })` finds a plan, mark with no call.
  - Otherwise `buildLearningPlan({ clerkUserId, analysisId, jobTitle: row.title ?? "", requirements, coverage, bullets, profileSkillNames, skillIdByName, budgetMin: null })`. If it resolves, mark generated (this includes zero gaps); if it throws, mark failed.
- **Log** `console.error(\`[lazy-stage] stage=${stage} error=${name}${code ? \` code=${code}\` : ""}\`)` — N7, no content.

- [ ] **Step 1 — failing tests.**
  - **Mocks** (`vi.hoisted` + `vi.mock`, as in `tests/db/queries/context-rail.test.ts`):
    - `@/lib/db` → `{ db: { analysis: { findFirst, updateMany }, interviewQuestion: { count, createMany }, learningPlan: { findFirst }, jdRequirement: { findMany } } }`
    - `@/lib/db/queries/analysis` → `getRequirements`, `getCoverage`, `getProfileById`
    - `@/lib/db/queries/profile` → `getBullets`, `toDomainBullets`
    - `@/lib/ai/services/interview` → `generateQuestions`
    - `@/lib/services/learning/build-plan` → `buildLearningPlan`
  - **Clock:** `vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOW)` with `NOW = new Date("2026-12-15T10:00:00.000Z")`.
  - **Fixtures**
    - ROW: `{ id: "a1", clerkUserId: "user_1", profileId: "p1", title: "Backend Engineer", company: "Acme", seniority: "senior", status: "ready", runningAt: null, prepGeneratedAt: null, prepFailedAt: null, learningGeneratedAt: null, learningFailedAt: null }`
    - REQ: `r1`, hard_skill, "Operate Postgres at scale", required, mentionCount 2, skillName "PostgreSQL", evidenceQuote = text
    - BULLET: `b1`, "Cut p99 query latency from 900 ms to 120 ms on Postgres", work, `work.0`, `["PostgreSQL"]`, 6
    - COV: `{ requirementId: "r1", status: "evidenced", evidenceBulletIds: ["b1"], rationale: "x" }`
    - profile: `{ id: "p1", resumeJson: { skills: [{ name: "PostgreSQL", keywords: ["SQL"] }] } }`
    - jdRequirement rows: `[{ skill: { id: "s1", name: "PostgreSQL" } }]`
    - a valid `InterviewQuestionOut` `Q(type, ids)`
  - **updateMany mock:** a call whose `data.runningAt instanceof Date` is a claim; the first claim returns `{count:1}` and later claims `{count:0}`; every other call returns `{count:1}`. Let `datas = () => db.analysis.updateMany.mock.calls.map(c => c[0].data)`.
  - **Tests:**
    1. **"two concurrent opens: one claim wins, one follows, one model call".** `Promise.all` of two `runLazyStage({..., stage: "prep"})` → outcomes sorted `["following","started"]`. Await `done` → `"generated"`. `generateQuestions` called once.
       - The claim call equals `{ where: { id: "a1", clerkUserId: "user_1", status: "ready", prepGeneratedAt: null, prepFailedAt: null, OR: [{ runningAt: null }, { runningAt: { lt: new Date(NOW.getTime() - RUN_LOCK_STALE_MS) } }] }, data: { runningAt: NOW } }`.
    2. **"retry clears the failure in the claim".** `retry: true` → the claim `where` has no `prepFailedAt` key and its `data` equals `{ runningAt: NOW, prepFailedAt: null }`.
    3. **"prep is idempotent on rows".** `count` → 3 → `generateQuestions` not called; `datas()` equals `[{runningAt: NOW}, {prepGeneratedAt: NOW, prepFailedAt: null}, {runningAt: null}]`.
    4. **"prep writes the questions and marks generated".** `count` 0; `generateQuestions` resolves `{ ok: true, value: { questions: [Q("technical",["b1"]), Q("gap",[])], aiRunId: "run1" } }` → `createMany` data length 2; `generateQuestions` called with `objectContaining({ clerkUserId: "user_1", analysisId: "a1", jobTitle: "Backend Engineer", company: "Acme", requirements: [REQ], bullets: [BULLET], absentRequirements: [] })`; `done` → `"generated"`.
    5. **"a model failure marks prep failed, logs no content, and releases".** `{ ok: false, error: { code: "model_error", message: "x" } }` → `datas()` equals `[{runningAt: NOW}, {prepFailedAt: NOW}, {runningAt: null}]`. The `console.error` spy's first arg matches `/^\[lazy-stage\] stage=prep error=Error/` and does not contain `"Postgres"`.
    6. **"no usable question is a failure, not an empty tab".** `questions: []` → `datas()` contains `{prepFailedAt: NOW}` and `createMany` is not called.
    7. **"learning draws prep first inside the same claim".** Push to an `order` array from both mocks → `order` equals `["prep","learning"]`. `datas()` equals `[claim, {prepGeneratedAt: NOW, prepFailedAt: null}, {learningGeneratedAt: NOW, learningFailedAt: null}, {runningAt: null}]`. `buildLearningPlan` is called exactly once with `objectContaining({ budgetMin: null, jobTitle: "Backend Engineer", profileSkillNames: ["PostgreSQL"], skillIdByName: new Map([["PostgreSQL","s1"]]) })`.
    8. **"learning after a failed prep goes on unbound".** The row has `prepFailedAt: NOW` → `generateQuestions` not called; `buildLearningPlan` called once; outcome `"generated"`.
    9. **"learning is idempotent on the plan row".** `learningPlan.findFirst` → `{id:"lp1"}` → `buildLearningPlan` not called; the learning marker is generated.
    10. **"zero gaps settles generated with no plan row".** `buildLearningPlan` resolves `{ gapCount: 0, fallbackCount: 0, stepCount: 0, narrativeDegraded: false, protectedNotice: null }` → `{learningGeneratedAt: NOW, learningFailedAt: null}`.
    11. **"a learning failure marks failed and done never rejects".** `buildLearningPlan` rejects → `done` resolves `"failed"`; `datas()` contains `{learningFailedAt: NOW}`; the last entry is `{runningAt: null}`.
    12. **"a missing profile fails the stage and still releases".** `getProfileById` → null → `"failed"`, and the last entry is `{runningAt: null}`.
- [ ] **Step 2.** `pnpm vitest run tests/services/pipeline/lazy-stages.test.ts` → FAIL (cannot resolve `@/lib/services/pipeline/lazy-stages`).
- [ ] **Step 3.** Implement per the algorithm. Nothing calls it yet. `run-analysis.ts` keeps its own `writeQuestions` until Task 5; the duplication lasts one task.
- [ ] **Step 4.** PASS, then green.
- [ ] **Step 5.** `feat(pipeline): runLazyStage — atomic claim, row-idempotent prep and learning`.

### Task 5: ④⑤ leave the run; the route draws a stage

**Files**
- Modify:
  - `lib/services/pipeline/run-analysis.ts`
  - `app/api/analyze/[id]/route.ts`
  - `lib/services/pipeline/stages.ts`
  - `lib/services/status/stalled.ts`
  - `app/(marketing)/status/page.tsx`
  - `app/(app)/analysis/[id]/parsing-screen.tsx`
- Create: `tests/app/analyze-route.test.ts`, `tests/services/pipeline/stages.test.ts`, `tests/services/status/stalled.test.ts`.

**Produces**
- `stages.ts`: `export const RUN_STAGES = [STAGES[0], STAGES[1], STAGES[2]] as const; export type RunStageKey = (typeof RUN_STAGES)[number]["key"];`. `STAGES` stays four long for `health.ts` and the status page's health lines.
- `stalled.ts`: `StalledRun.resumesAt: RunStageKey`; walks `RUN_STAGES`; `_count` selects only `jdRequirements`, `coverageItems`, `resumeDrafts`; `BAND_END: Record<RunStageKey, number>`.
- Status page lines ~107 and ~118 use `RUN_STAGES` (label and "of N"). Lines 48–49 keep `STAGES`.
- Parsing screen: `const shown = RUN_STAGES;`. Update the comments at lines 21, 138–141, 159 and 285–288: Prep and Learning are drawn when their tabs open.
- **`run-analysis.ts`**, these edits only:
  - Delete the imports `generateQuestions`, `buildLearningPlan`, `toQuestionRows`.
  - Delete the `prepAndLearning` block (lines 407–474), the ④⑤ emits (648–668), `MAX_QUESTION_BULLETS` and `writeQuestions` (929–964).
  - In `resumeState`: remove `preparing` and `learning` from the return type and the empty return; remove `interviewQuestions` from `_count` and `learningPlan` from the select; remove the two table rows and the learning paragraph from its docblock.
  - Header lines 33–34 become one line: `④ ⑤ prep, learning → drawn when their tab is first opened (lazy-stages.ts)`.
  - The comment above `status: "ready"` (640–644) says ③ is the run's last stage.
- **`route.ts`**
  - Import `RUN_LOCK_STALE_MS` and `lazyStageStateOf` from `@/lib/services/pipeline/background`, `runLazyStage` from `…/lazy-stages`, `parseLazyStage` from `@/lib/domain/lazy-stages`, `lazyStageEstimate` from `@/lib/domain/tokens`.
  - Delete the `?resume=1` exception and its comment.
  - Before the `ready` short-circuit: `const stageParam = search.get("stage"); if (stageParam !== null) return startLazyStage(userId, analysis, stageParam, search.get("retry") === "1");`
  - Private `startLazyStage`, in this order:
    1. unknown stage → `400 "unknown stage"`;
    2. status not ready → `409 {outcome:"not_ready"}`;
    3. state `generated` → `200 {outcome:"generated"}`;
    4. `failed` and not retry → `200 {outcome:"failed"}`;
    5. `running` → `202 {outcome:"following"}`, with no meter check;
    6. meter → `402 {error}`;
    7. `runLazyStage`; if `started`, `after(start.done)`; → `202 {outcome}`.

- [ ] **Step 1 — failing tests.**
  - **Route test mocks:**
    - `next/server` → `{ after: vi.fn() }`
    - `@clerk/nextjs/server` → `{ auth: vi.fn().mockResolvedValue({ userId: "user_1" }) }`
    - `@/lib/services/pipeline/run-analysis` → `{ runAnalysis: vi.fn() }`
    - `@/lib/services/pipeline/lazy-stages` → `{ runLazyStage: vi.fn() }`
    - `@/lib/db/queries/analysis` → `{ getAnalysis }`
    - `@/lib/services/auth` → `{ checkTokenAllowance }`
    - `@/lib/db` → `{ db: { analysis: { updateMany: vi.fn() } } }`
  - `READY` = status `ready`, `queuedAt: null`, `runningAt: null`, all markers null, id `"a1"`. `post = (qs) => POST(new Request(\`https://x.test/api/analyze/a1${qs}\`, { method: "POST" }), { params: Promise.resolve({ id: "a1" }) })`.
  - **Route tests:**
    1. `?stage=bogus` → 400; `runLazyStage` not called.
    2. `?stage=prep` → 202, json `{outcome:"started"}`; `checkTokenAllowance` called with `("user_1","prep",6_000)`; `runLazyStage` called with `{ clerkUserId: "user_1", analysisId: "a1", stage: "prep", retry: false }`; `after` called with the mocked `done` promise.
    3. `?stage=learning` with prep unsettled → estimate `8_400`; with `prepFailedAt` set → `2_400`.
    4. `learningGeneratedAt` set → 200 `{outcome:"generated"}`; neither the meter nor the run is called.
    5. `prepFailedAt` set, no retry → `{outcome:"failed"}` and no run; `&retry=1` → run called with `retry: true`.
    6. Meter refuses (`{ok:false,error:{code:"token_wall",message:"m"}}`) → 402, and `runLazyStage` not called.
    7. `runningAt: new Date()` → 202 `{outcome:"following"}`; neither the meter nor the run is called.
    8. `?resume=1` on READY → the body text equals `'{"stage":"preparing","state":"done","progressPct":100}\n'`; `runAnalysis` and `runLazyStage` not called.
    9. status `parsing` with `?stage=prep` → 409.
  - **stages test:** `RUN_STAGES.map(s => s.key)` equals `["reading","matching","rewriting"]`; `STAGES.length` is 4.
  - **stalled test** (mock `@/lib/db`):
    - counts `{1,1,0}` → `{ resumesAt: "rewriting", stageIndex: 2, progressPct: 45 }`;
    - counts `{1,0,0}` → `{ resumesAt: "matching", stageIndex: 1, progressPct: 25 }`;
    - `findFirst.mock.calls[0][0].select._count.select` equals `{ jdRequirements: true, coverageItems: true, resumeDrafts: true }`.
- [ ] **Step 2.** `pnpm vitest run tests/app/analyze-route.test.ts tests/services/pipeline/stages.test.ts tests/services/status/stalled.test.ts` → FAIL (400 expected but the analysis is ready, so it returns the NDJSON line; `RUN_STAGES` undefined).
- [ ] **Step 3.** Implement as listed. Then `grep -n "prepAndLearning\|writeQuestions\|preparing:" lib/services/pipeline/run-analysis.ts` → only the `followExistingRun` `stage: "preparing"` emit (line ~119) remains.
- [ ] **Step 4.** PASS, then green.
- [ ] **Step 5.** `refactor(pipeline): prep and learning leave the run; ?stage= draws them on demand`.

### Task 6: Client-only trigger on Prep and Learning

**Files**
- Create: `components/lazy-stage.tsx`, `tests/app/lazy-stage.test.tsx`, `tests/structure/lazy-stage.test.ts`.
- Modify: `components/background-pending.tsx` (delete `ResumeStageButton` and update the docblock), `app/(app)/analysis/[id]/prep/page.tsx`, `app/(app)/analysis/[id]/learning/page.tsx`.

**Produces** (`"use client";` on line 1):
```ts
export interface LazyStageCopy { pendingTitle: string; pending: string; failedTitle: string; failed: string; retryLabel: string }
export function LazyStage(props: { analysisId: string; stage: LazyStage; state: Exclude<LazyStageState, "generated">; copy: LazyStageCopy }): JSX.Element;
```
- **Auto-fire:** `useRef(false)` guard against StrictMode double fire. `useEffect` on `[state]`: when `state === "not_started"` and the ref is false, set the ref and call `start(false)`.
- **`start(retry)`:** `fetch(lazyStageUrl(...), { method: "POST" })`.
  - 402 → show `body.error?.message ?? "Your limit is used up for now."`.
  - Other non-ok → "We couldn’t start this. Try again in a moment."
  - ok → `router.refresh()`: the layout poller takes over once `runningAt` is live.
  - Network error → "We couldn’t reach Roleform. Check your connection and try again."
- **Render:**
  - `failed`, or a local error → `EmptyState(failedTitle or the error) + <Button busy>` with `retryLabel`. The click calls `start(state === "failed")`.
  - Otherwise → `<SectionPending title={pendingTitle}>{pending}</SectionPending>`.

**Pages (server).** In each, when no rows: `const state = lazyStageStateOf(analysis, …)`. `generated` → the honest empty state; otherwise `<LazyStage … copy={…} />`.
- **Prep:** the generated-but-empty title is "No questions for this posting".
  - `pendingTitle`: "Drawing your interview questions"
  - `pending`: "The questions this posting invites are written the first time you open this tab. It fills in on its own."
  - `failedTitle`: "Prep didn't generate for this posting"
  - `failed`: "Your résumés and match are unaffected. Trying again runs only this step — nothing that already finished is charged twice."
  - `retryLabel`: "Generate the questions"
- **Learning:** "Nothing here to close" only when the state is `generated`.
  - `pendingTitle`: "Matching your gaps to courses"
  - `pending`: "What this posting asks for that your profile doesn’t evidence is matched against the vetted catalog the first time you open this tab. It fills in on its own."
  - `failedTitle`: "Learning didn't generate for this posting"
  - `failed`: "Your résumés, match and questions are unaffected. Trying again runs only this step."
  - `retryLabel`: "Match the gaps again"
- Remove the `backgroundRunning`, `SectionPending` and `ResumeStageButton` imports from both pages.

- [ ] **Step 1 — failing tests.**
  - `tests/app/lazy-stage.test.tsx`: `renderToStaticMarkup`, `vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))`, `globalThis.fetch = vi.fn()`.
    - `failed` → html includes `failedTitle` and `retryLabel`.
    - `running` → includes `pendingTitle` and `role="status"`.
    - `not_started` → includes `pendingTitle`, and `fetch` is not called (effects do not run on the server).
  - `tests/structure/lazy-stage.test.ts` (`APP_SOURCES`, `importsOf`, `sourceOf`; every filter excludes `tests/`):
```ts
it("the trigger is a client component", () => expect(sourceOf("components/lazy-stage.tsx")).toMatch(/^"use client";/));
it("only the Prep and Learning tabs render it", () => expect(APP_SOURCES().filter((f) => !f.startsWith("tests/") && importsOf(f).includes("@/components/lazy-stage")).sort())
  .toEqual(["app/(app)/analysis/[id]/learning/page.tsx", "app/(app)/analysis/[id]/prep/page.tsx"]));
it("both tabs are server components", () => { for (const f of ["app/(app)/analysis/[id]/learning/page.tsx", "app/(app)/analysis/[id]/prep/page.tsx"]) expect(sourceOf(f)).not.toMatch(/^"use client"/); });
it("only the client trigger builds the stage URL", () => expect(APP_SOURCES().filter((f) => !f.startsWith("tests/") && f !== "lib/domain/lazy-stages.ts" && /\blazyStageUrl\(/.test(sourceOf(f)))).toEqual(["components/lazy-stage.tsx"]));
it("only the analyze route starts a stage", () => expect(APP_SOURCES().filter((f) => !f.startsWith("tests/") && f !== "lib/services/pipeline/lazy-stages.ts" && /\brunLazyStage\(/.test(sourceOf(f)))).toEqual(["app/api/analyze/[id]/route.ts"]));
it("nothing asks for ?resume=1 any more", () => expect(APP_SOURCES().filter((f) => !f.startsWith("tests/") && sourceOf(f).includes("resume=1"))).toEqual([]));
```
- [ ] **Step 2.** `pnpm vitest run tests/app/lazy-stage.test.tsx tests/structure/lazy-stage.test.ts` → FAIL (`components/lazy-stage` not found; `background-pending.tsx` still contains `resume=1`).
- [ ] **Step 3.** Implement.
- [ ] **Step 4.** PASS, then green.
- [ ] **Step 5.** `feat(analysis): Prep and Learning draw themselves on first open (client-only trigger)`.

### Task 7: "Not drawn yet" elsewhere; roadmap waits for both stages

**Files**
- Modify:
  - `lib/domain/analysis-nav.ts`
  - `app/(app)/analysis/[id]/layout.tsx`
  - `lib/db/queries/context-rail.ts`
  - `app/(app)/analysis/[id]/context-rail.tsx`
  - `app/actions/roadmap.ts`
  - `app/(app)/analysis/[id]/roadmap/page.tsx`
  - `app/(app)/analysis/[id]/schedule/page.tsx`
  - Tests: `tests/domain/analysis-nav.test.ts`, `tests/db/queries/context-rail.test.ts`, `tests/app/analysis-layout.test.ts`
- Create: `components/stage-not-drawn.tsx`, `tests/app/context-rail-view.test.tsx`, `tests/app/roadmap-actions.test.ts`.

**Produces**
- **`SectionCounts`** gains `prepDrawn: boolean; learningDrawn: boolean`. In `sectionCountLabels`:
  - `prep`: `questions > 0 || prepDrawn` → `String(questions)`; else `generating ? "Preparing…" : "—"`.
  - `learning`: the same, using `gaps` and `` `${n} gap(s)` ``.
- **Layout:** move the `counts` build after the `!analysis` redirect and set `prepDrawn: analysis.prepGeneratedAt !== null, learningDrawn: analysis.learningGeneratedAt !== null`. `getTabCounts` is unchanged.
- **`RailData.drawn: { prep: boolean; learning: boolean }`.** The analysis select becomes `{ profileId: true, prepGeneratedAt: true, learningGeneratedAt: true }`.
- **Rail view:**
  - `prep`: `data.prep` → `PrepBlock`; `!data.drawn.prep` → `NotDrawnBlock` (MessagesSquare icon, title "Answers", text "Not drawn yet.", link "Open Interview prep" to `${base}/prep`, " to draw this posting’s questions."); otherwise null.
  - `learning`: when `!data.drawn.learning && !data.learning` → `NotDrawnBlock` (BookOpen icon, "Next course", link "Open Learning" to `${base}/learning`); otherwise `LearningBlock`, whose `!planned` text becomes "No course in the plan for this posting."
- **`components/stage-not-drawn.tsx`** (server, no `"use client"`, no `fetch`): `StageNotDrawn({ title, children, links: { href: string; label: string }[] })` = `EmptyState` plus a row of `<Link className="btn btn-secondary btn-sm no-underline">`.
- **`buildRoadmap`:** after the `roadmapExists` early return, `if (!stagesSettled(analysis)) return err(appError("invalid_input", "Open Interview prep and Learning first — the roadmap is built from them."))`.
- **Roadmap page:** keep the `SectionPending` branch. Then, `!roadmap && !stagesSettled(analysis)` → `StageNotDrawn` with title "Open Interview prep and Learning first" and body "The roadmap is assembled from this posting’s questions and courses, and each is drawn the first time you open its tab." Links: "Interview prep" → `/analysis/${id}/prep`, "Learning" → `/analysis/${id}/learning`.
- **Schedule page:** after the pending branch, `topics.length === 0 && analysis.learningGeneratedAt === null` → `StageNotDrawn` with title "Open Learning first" and body "Your study plan is built from the Learning tab, which is drawn the first time you open it." Link: "Learning".

- [ ] **Step 1 — failing tests.**
  - **analysis-nav:** add `prepDrawn: true, learningDrawn: true` to the base `counts`, which keeps the existing expectations.
    - Change the "Preparing…" test input to `{ ...counts, questions: 0, gaps: 0, prepDrawn: false, learningDrawn: false }` with `true` → both `"Preparing…"`.
    - New: the same input with `false` → `prep: "—", learning: "—"`.
    - New: `{ ...counts, questions: 0, gaps: 0 }` with `false` → `prep: "0", learning: "0 gaps"`.
  - **context-rail query:** `findFirst` → `{ profileId: "p1", prepGeneratedAt: new Date(), learningGeneratedAt: null }` → `r.drawn` equals `{ prep: true, learning: false }`, and the select equals `{ profileId: true, prepGeneratedAt: true, learningGeneratedAt: true }`.
  - **context-rail-view:** mock `next/navigation` `usePathname` (variable path) and `@/lib/db` → `{ db: {} }`.
    - Data: all blocks null, `planned: false`, `drawn: { prep: false, learning: false }`, `on` all false.
    - At `/analysis/a1/prep` the html includes `href="/analysis/a1/prep"` and "Not drawn yet".
    - At `/analysis/a1/learning` it includes `href="/analysis/a1/learning"`.
    - With `drawn.learning: true` it includes "No course in the plan for this posting." and not "Not drawn yet".
  - **roadmap-actions:** mock `next/cache`, `@/lib/db`, `@/lib/services/auth` (`requireUser` → ok `"user_1"`, `checkRoadmapAllowance` → ok), `@/lib/services/features` (`requireFeature` → ok), `@/lib/db/queries/analysis` (`getAnalysis`), `@/lib/db/queries/roadmap` (`roadmapExists` → false, `getRoadmap`, `createRoadmap` → `"rm1"`).
    - Unsettled (ready, `prepGeneratedAt` null, `prepFailedAt` null, `learningGeneratedAt` set) → `error.code` `"invalid_input"` and the message matches `/Interview prep and Learning/`; `checkRoadmapAllowance` and `createRoadmap` not called.
    - Settled (`prepFailedAt` and `learningGeneratedAt` set) → `{ ok: true, value: { roadmapId: "rm1" } }`.
  - **analysis-layout:** the layout source contains `prepDrawn: analysis.prepGeneratedAt !== null`.
- [ ] **Step 2.** `pnpm vitest run tests/domain/analysis-nav.test.ts tests/db/queries/context-rail.test.ts tests/app/context-rail-view.test.tsx tests/app/roadmap-actions.test.ts tests/app/analysis-layout.test.ts` → FAIL.
- [ ] **Step 3.** Implement. Extend the Task 6 structure test with `it("the not-drawn card cannot trigger anything")`: `components/stage-not-drawn.tsx` has no `"use client"` and no `fetch(`.
- [ ] **Step 4.** PASS, then green.
- [ ] **Step 5.** `feat(analysis): not-drawn states on counts, rail, roadmap and study plan; roadmap waits for both stages`.

### Task 8: Scenario questions on the deeper writer

**Files**
- Modify:
  - `lib/ai/openai/models.ts`
  - `lib/ai/agents/define.ts`
  - `lib/ai/agents/question-writer.ts`
  - `lib/ai/prompts/question-writer.ts`
  - `lib/ai/system-prompts/generate-questions.ts`
  - `lib/ai/system-prompts/versions.ts`
  - `lib/ai/schemas/interview-questions.ts`
  - `lib/ai/services/interview.ts`
  - `lib/services/pipeline/lazy-stages.ts`
  - Tests: `tests/ai/agents.test.ts`, `tests/ai/system-prompts.test.ts`, `tests/ai/prompts.test.ts`, `tests/ai/prompts.fixtures.ts`, `tests/ai/schemas/interview-questions.test.ts`, `tests/services/pipeline/lazy-stages.test.ts`
- Create: `lib/ai/system-prompts/archive/interview-questions-v7.ts`.

**Produces**
- **`models.ts`:** `ModelRole = "writer" | "writer-fast" | "writer-deep" | "checker"` with `MODELS["writer-deep"] = "gpt-6-sol"`. Comment: the owner allowed a more capable model for interview questions on 2026-12-15; cost per run must be watched by `ai_runs.model` against specs §11's <$0.35 target; no price is recorded here until measured. `WriterRole` widens automatically.
- **`define.ts`:** `model: WriterRole` (import the type from `../openai/models`).
- **`QuestionWriterInput`** gains `seniority: string | null`. There is no `rawText` field and never will be.
- **`questionWriter`:** `model: "writer-deep"`, `reasoningEffort: "medium"`, `maxOutputTokens: 16_000`, `timeoutMs: 120_000`. Everything else unchanged.
- **`verify`** additions, after the existing checks:
  - system_design with no digit (`/\d/`) → `` `${n} system_design question(s) state no scale. Give users, requests per second or data size, one SLO, one hard constraint and what is expected in 45 minutes.` ``
  - technical with no digit and no requirement `skillName` (case-insensitive substring of `text`) → `` `${n} technical question(s) name no number and no tool from <requirements>. Open on a concrete symptom or trade-off on a named tool.` ``
- **Schema:** `text` max **600**, with the describe "A scenario this posting would plausibly produce, with at least two stated constraints. Never a generic stock question."
- **Prompt context** `staticContext`: after the Role line, `` `<seniority>${i.seniority ?? "unstated"}</seniority>` ``. Each requirement line is ``- [${r.necessity}, ${r.kind}, mentioned ${r.mentionCount}×] ${r.text}`` plus `` ` — posting: "${r.evidenceQuote.slice(0, 200)}"` `` when `evidenceQuote !== text`.
- **`generateQuestions`** args gain `seniority: string | null` and pass it through. `lazy-stages.ts#writeQuestions` passes `row.seniority`.
- **`PROMPT_VERSIONS.generateQuestions = "interview-questions@8"`.**
- **`archive/interview-questions-v7.ts`:** `export const GENERATE_QUESTIONS_V7` = the current @7 template, byte-identical (import `../shared`, with a v6-style docblock).
- **New `SYSTEM.generateQuestions`**, the exact text (`import { HARD, LAW, STYLE } from "./shared";`):
```
Predict the hardest interview questions THIS posting will produce for THIS candidate — the ones a senior interviewer uses to separate a hire from a near-miss. ${LAW}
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
Self-check: twelve questions, four likely, every question a scenario with two stated constraints, every system_design question states scale, an SLO, a hard constraint and the 45-minute expectation, every technical question names a tool from the posting or the bullets, every non-gap question cites a given id, three checkpoints each written about the answer.
```

- [ ] **Step 1 — failing tests.**
  - **agents.test:**
    - New: "interview questions run on the deeper writer" → `MODELS["writer-deep"] === "gpt-6-sol"`; `questionWriter.model === "writer-deep"`, `reasoningEffort === "medium"`, `maxOutputTokens === 16_000`, `timeoutMs === 120_000`; `Object.values(AGENTS).filter(a => a.model === "writer-deep").map(a => a.name)` deepEquals `["interview_questions"]`.
    - Rename the "12K ceiling" test to "16K" and set `assert.equal(questionWriter.maxOutputTokens, 16_000)`.
    - Give its `ok` fixture `text: "After a deploy p99 went from 80 ms to 900 ms. Diagnose in order."`.
    - New verify test. Input `requirements: [{ id: "r1", kind: "hard_skill", text: "Kafka", necessity: "required", mentionCount: 1, skillName: "Kafka", evidenceQuote: "Kafka" }]`, `seniority: "senior"`:
      - design text "Design notifications for 20M users at 5k sends/s; 99.9% within 60 s; the EU region can fail. 45 minutes." → `null`;
      - "Design a notification system that scales well." → matches `/system_design question\(s\) state no scale/`;
      - technical "Consumers on Kafka fall behind after a rebalance. What do you check first?" → `null`;
      - "How do you keep a message queue healthy?" → matches `/technical question\(s\) name no number and no tool/`.
  - **system-prompts.test:**
    - The versions test → `"interview-questions@8"`.
    - `sha(GENERATE_QUESTIONS_V7)` → `"4eebe430ae4ae48799e41372ff359eb11a09a5dc9a4d497df6ffca8f550e0c5a"`.
    - New test "@8 asks for scenarios": `SYSTEM.generateQuestions` contains each of "at least two stated constraints", "Scenario numbers describe the hypothetical situation, never the candidate", "what is expected inside 45 minutes", `three or four "technical" and two or three "system_design"`, "<seniority>", "text ≤ 70 words".
    - Keep the @7 strings test.
    - The `generateQuestions` hash in the `SYSTEM` pin → the value printed by the failing run, once the text is in.
  - **prompts.fixtures:**
    - `question_writer` gains `seniority: "senior"`.
    - Its first requirement becomes `{ ...requirement("r1", "React at scale"), evidenceQuote: "You will own a React app serving 2M users" }`.
  - **prompts.test:**
    - New: `assembled.question_writer` contains `<seniority>senior</seniority>` and `- [required, hard_skill, mentioned 2×] React at scale — posting: "You will own a React app serving 2M users"`.
    - The `question_writer` pin → the new printed hash.
  - **schema test:** `text: "x".repeat(600)` succeeds; `"x".repeat(601)` fails.
  - **lazy-stages test 4:** `generateQuestions` also called with `seniority: "senior"`.
- [ ] **Step 2.** `pnpm vitest run tests/ai tests/services/pipeline/lazy-stages.test.ts` → FAIL: `MODELS["writer-deep"]` undefined, version still @7, the archive is missing.
- [ ] **Step 3.** Implement. Run again and copy the two printed hashes (the `SYSTEM.generateQuestions` sha and the `question_writer` assembled sha) into the pins. Those are the only pins allowed to change. If any other hash moves, STOP.
- [ ] **Step 4.** PASS, then green.
- [ ] **Step 5.** `feat(ai): interview-questions@8 — scenario questions on writer-deep with stricter verify`.

### Task 9: Question-writer eval set

**Files**
- Modify: `scripts/evals/fixtures.ts`, `scripts/evals/live.ts`, `tests/scripts/eval-fixtures.test.ts`.
- Create: `scripts/evals/fixtures/question-writer/postings.json`.

**Produces**
```ts
export const QuestionCase = z.object({
  id: z.string(),
  family: z.enum(["backend", "data", "frontend", "product", "non_engineering"]),
  engineering: z.boolean(),
  jobTitle: z.string().min(3), company: z.string(),
  seniority: JdMetaSchema-style enum: z.enum(["intern","junior","mid","senior","staff","lead","director","unstated"]),
  requirements: z.array(z.object({ text: z.string().min(3), kind: RequirementSchema.shape.kind, necessity: RequirementSchema.shape.necessity,
    skillName: z.string().nullable(), evidenceQuote: z.string().min(3), evidenced: z.boolean() })).min(5),
  bullets: z.array(z.string().min(10)).min(5),
});
// SETS["question-writer"] = { postings: { schema: QuestionCase, min: 5 } }
```
`RequirementSchema` comes from `../../lib/ai/schemas/jd-analysis`.
- **`live.ts`**, `case "question-writer"`:
  - Map requirements to `DomainRequirement` with `crypto.randomUUID()` ids, `mentionCount: 2`; bullets via `bulletOf`; `absentRequirements` = those with `evidenced: false`.
  - Call `generateQuestions({ clerkUserId: USER, analysisId: ANALYSIS!, jobTitle, company, seniority, requirements, bullets, absentRequirements })`.
  - Return `{ id, family, byType: count per type, designWithDigits: n/m, technicalConcrete: n/m, maxWords, texts }` or `{ id, error }`.
  - Without this case the `switch` stops being exhaustive and typecheck fails, so this is the wiring check.
- **Fixtures:** 5 anonymised cases with ids `qw-backend` (senior), `qw-data` (mid), `qw-frontend` (senior), `qw-product` (product manager, `engineering: false`), `qw-cs` (customer success manager, `engineering: false`).
  - Each has ≥5 requirements, at least one `evidenced: false`, and ≥5 bullets carrying real-looking numbers.
  - No real names, employers or emails. Use placeholder companies such as "Northwind Payments".
  - Engineering cases have ≥2 requirements with a non-null `skillName`.
- **Test** (append to `tests/scripts/eval-fixtures.test.ts`), `loadSet("question-writer","postings")`:
  - length ≥ 5;
  - the `family` set equals all five;
  - every case has ≥1 `evidenced: false`;
  - every `engineering: true` case has ≥2 requirements with `skillName !== null`;
  - every `non_engineering` or `product` case has `engineering: false`.

- [ ] **Step 1.** Write the test. **Step 2.** `pnpm vitest run tests/scripts/eval-fixtures.test.ts` → FAIL (`SETS["question-writer"]` undefined). **Step 3.** Implement; then `pnpm eval question-writer --dry` → `✓ question-writer/postings: 5 cases valid`. **Step 4.** Green, plus the scripts tsc baseline (4 errors). **Step 5.** `test(evals): question-writer eval set across five posting families`.

### Task 10: Copy and docs

**Files:** `lib/content/docs.ts`, `lib/content/helper.ts`, `components/landing-home.tsx`, `docs/product/specs.md`, `CLAUDE.md`. No test changes; the suite stays green and `token-copy.test.ts` checks the new copy.

- **`docs.ts`**
  - Title: "Three stages, and what each one refuses to do".
  - Section 04 heading: "Then, when you open them: questions and courses".
  - Body: "Prep and Learning are drawn the first time you open each tab, not during the run — a posting you only want résumés for never pays for them. We draw the questions this posting invites, grouped by family, and match what you can't evidence to a vetted course catalog."
  - Keep both refusals.
- **`helper.ts`:** "all four stages" → "all three stages"; "starts the four stages" → "starts the three stages"; "Four stages run in order." → "Three stages run in order."
- **`landing-home.tsx`:** "Read how the four stages work" → "Read how the three stages work". This file may conflict with the server-components task; jiraiya resolves.
- **`specs.md`**
  - **§8 Flow:** replace the ④ and ⑤ lines with
    `④ interview / ⑤ learning — not in the run: drawn on first open of Prep / Learning (lib/services/pipeline/lazy-stages.ts); learning draws prep first if it never ran`.
    The parsing line becomes "leaves for results when ③ ends".
  - **F3:** rewrite the "screen leaves" paragraph. ③ is the run's end. Prep and Learning draw on first open through `POST /api/analyze/[id]?stage=prep|learning[&retry=1]`, claimed on `runningAt`. While a claim is live, the layout poller and `SectionPending` behave as before. A failed stage offers retry. `?resume=1` is gone.
  - **F7:** add a "**Drawn on first open (Dec 2026).**" paragraph:
    - the trigger is a client effect only (never a server component — Link prefetch renders those);
    - prep_generated_at / prep_failed_at;
    - the meter (`SpendKind` prep).
    Add a "**Scenario questions (interview-questions@8, Dec 2026).**" paragraph:
    - the bar;
    - the 3–4 technical / 2–3 system_design mix;
    - numbers describe the hypothetical;
    - writer-deep = gpt-6-sol on the owner's decision of 2026-12-15, cost watched via `ai_runs.model` against §11.
  - **F8:** add the same "drawn on first open" paragraph. Learning ensures prep first; a zero-gap posting settles free; "Nothing here to close" only when `learning_generated_at` is set.
  - **F21:** the roadmap refuses to build until both stages are settled.
  - **§6.2** (near line 462): the four `analyses` columns and the two `*_one_outcome` CHECKs.
  - **§10 table:** the `interview_questions` row reads `interview-questions@8`, model `writer-deep`. The Writers sentence names `writer-deep = gpt-6-sol`.
  - **Line ~2486:** `interview-questions@8`, `maxOutputTokens` 16,000.
- **`CLAUDE.md`** (no N-rule touched)
  - §8 LLM row: "on GPT-6 Luna writers" → "on GPT-6 Luna writers (interview questions on GPT-6 Sol, owner decision 2026-12-15)".
  - §10 tree: `pipeline/                the analysis run (①–③) · lazy-stages: Prep and Learning on first open`.
- [ ] **Steps.** Edit, then run `pnpm vitest run tests/structure tests/domain/analysis-nav.test.ts` and the three green commands.
- [ ] **Commit:** `docs: prep and learning drawn on first open; scenario questions`.

## Review focus for neji
1. **Function time limit.** A learning claim that first draws prep runs two model calls in one invocation. Prep alone can take 2 × 120 s on writer-deep with one retry, then learning's call, against `maxDuration` 300. A killed invocation leaves the claim stale for 6 minutes with no marker. Check that the next open re-claims and that prep's row-idempotency skips the paid work.
2. **Sharing `running_at`.** Check the lazy claim (`status: "ready"`) against `runAnalysis` (parsing) and `rebuildWithConfirmedSkills` (`ready` → `parsing` under the same OR). No path should let two writers hold the row, and the release must not clear a claim it does not own.
3. **"generated" versus "has rows".** Zero gaps → generated with no plan, which shows "Nothing here to close". A failed learning run must never show that copy. Questions all dropped after the model → failed, never "0".
4. **Prefetch must never bill.** No server component, `StageNotDrawn`, rail block or roadmap page may reach `lazyStageUrl` or `runLazyStage`. The structure tests pin this; read the prep and learning pages for any server-side call.
5. **§3 in the new prompt.** Scenario numbers must never read as the candidate's own, and gap questions must still coach honest positioning. Read `pnpm eval question-writer` output, at the gate rather than in CI, for questions that put a metric or tool into the candidate's mouth. Also check the backfill: `prep_failed_at` only for `ready` rows with zero questions, never `learning_failed_at`.
