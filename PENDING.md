# PENDING.md — Roleform

Every piece of pending work lives here, and only here.

**Format.** `- [ ] item` while open. When the commit that finishes it lands, the same commit
changes the line to `- [x] ~~item~~ — <YYYY-MM-DD>` (the commit is `git log -S "~~item~~"`; a commit cannot name its own sha). Lines are never deleted —
the struck list is the record. New work gets its line *before* its first failing test.

---

## Systematic layout + TDD — `docs/superpowers/plans/2026-10-26-systematic-layout-and-tdd.md`

- [x] ~~Task 1: Vitest harness, PENDING.md, test-first policy~~ — 2026-10-26
- [x] ~~Task 2: Port the offline fixture scripts to Vitest~~ — 2026-10-26
- [x] ~~Task 3: Tested module-move codemod~~ — 2026-10-26
- [x] ~~Task 4: AI provider (`openai/`), checkers (`typesafe/`), `services/` folders~~ — 2026-10-26
- [x] ~~Task 5: Split system prompts into `lib/ai/system-prompts/`, byte-identical~~ — 2026-10-26
- [x] ~~Task 6: Per-agent user-prompt builders in `lib/ai/prompts/`~~ — 2026-10-26
- [x] ~~Task 7: `lib/services/` and `lib/shared/`~~ — 2026-10-26
- [x] ~~Task 8: Scripts layout (`scripts/db`, `catalog`, `ops`)~~ — 2026-10-26
- [x] ~~Task 9: Docs under `docs/product/`, CLAUDE.md §10 drift guard~~ — 2026-10-26
- [x] ~~Task 10: Carry over pending work from earlier plans, final verification~~ — 2026-10-26

## Agent team — `.claude/agents/`

- [x] ~~Six Naruto-named project agents (ino · hokage · shikamaru · kakashi · neji · jiraiya), pinned by `tests/structure/agents.test.ts`, documented in CLAUDE.md §16~~ — 2026-10-26

## Catalog refresh — `docs/superpowers/plans/2026-10-26-catalog-refresh.md` (branch `feat/learning-catalog-refresh`)

- [x] ~~Task 1: pure `lib/domain/catalog-refresh.ts` (TTL, `isDue`, `nextStatus`)~~ — 2026-10-26
- [ ] Minor: `lib/domain/catalog-refresh.ts` — drop the no-op `void current;` (repo convention is an `_`-prefixed unused param) — neji, Task 1 review
- [x] ~~Task 2: `lib/services/cron.ts` (`cronAuthorised` moved, `CRON_JOBS`) + `tests/structure/cron.test.ts`~~ — 2026-10-26
- [x] ~~Task 3: `refreshDueLinks` in `lib/services/learning/refresh-catalog.ts`~~ — 2026-10-26
- [ ] Minor: T13 in tests/services/learning/refresh-catalog.test.ts is a tripwire only — misses `data: { url }` shorthand, spreads, `type`/`qualityScore` writes
- [ ] Minor: `bundlesNamingNonActive` loads every non-active id (grows forever since dead is permanent) — switch to an EXISTS join if dead rows reach thousands
- [ ] Measure one real `rebuildBundles()` at the phase gate (estimated 3–10 s, ~290 sequential round trips; refresh budget assumes ≤ ~50 s)
- [x] ~~Task 4: `/api/cron/catalog` route + middleware + `CRON_JOBS` entry~~ — 2026-10-26
- [ ] Minor: tests/structure/cron.test.ts first-statement guard checks a function named `handle` but not that GET/POST export it — neji, Task 4 review
- [ ] Minor: tests/app/cron-catalog.test.ts throw-test title says 'count-free log' — it asserts an error-free log — neji, Task 4 review
- [x] ~~Task 5: `scripts/db/schedule.ts` schedules every `CRON_JOBS` job~~ — 2026-10-26
- [ ] scripts/db/schedule.ts: `vault.update_secret(id, secret)` keeps production's old description — pass name + 'Bearer token for /api/cron/* (N24)' (verify against a non-production DB) — neji, Task 5 review
- [ ] scripts/db/install-schedule.ts: unschedule-then-schedule per job is not atomic and now runs on EVERY production deploy — a dropped connection between the two leaves that job unscheduled (deploy fails loudly; old deployment keeps serving). Fix: drop the unschedule (pg_cron ≥ 1.3 `cron.schedule(name, …)` replaces by name — atomic per job) or wrap in `sql.begin`; verify against a non-production DB — neji, Task 5 review
- [ ] Minor: tests/services/cron.test.ts picks jobs by index — find by name — neji, Task 5 review
- [x] ~~Task 6: seed stagger + checkCourseLink + catalogProblems gate; link-check alignment~~ — 2026-10-26
- [ ] Seed: a link the seed itself finds dead is skipped and stays `active` in the DB until the cron re-checks it (≤7 days) — on a dead verdict, `updateMany({ where: { url, status: "active" }, data: { status: "dead", checkedAt: today } })` (pre-existing) — neji, Task 6 review
- [x] ~~Seed `--skip-link-check` still stamps `verifiedAt: today` on rows it never checked (pre-existing; plan kept it) — neji, Task 6 review~~ — 2026-10-26
- [ ] Seed never writes `author`; bundles fall back to `provider` for diversity — neji, Task 6 review
- [x] ~~Task 7: docs — N24, §8, §10, specs F8/F29, README, notifications, courses.ts header, schema `///`, corpus-health overdue30~~ — 2026-10-26
- [ ] /api/cron/reminders has no claimUntil deadline — relies on maxDuration 60 / pg_net 55 s (N24 wording now says so) — neji, Task 7 review
- [ ] Seed should mark rows absent from COURSES as `quarantined`
- [ ] A live re-seed returns `quarantined`/`stale` rows to active (recorded in a seed comment) — revisit if quarantine becomes a deliberate curator verdict; pairs with the 'mark rows absent from COURSES quarantined' item — neji, final review
- [ ] Death is decided by one 404/410 (or oEmbed 400/404) from a Vercel IP — a host that 404s datacenter IPs would quietly shrink the catalog; watch the `dead=` count in `[cron:catalog]` logs — neji, final review
- [ ] Spec F8 could state the seed's full write rule: a blocked re-seed re-stamps checked_at but never changes status; --skip-link-check writes neither — neji, final review

## Deploy-time sync — `docs/superpowers/plans/2026-10-26-deploy-time-sync.md` (branch `feat/deploy-time-sync`)

- [x] ~~Task 1: `scripts/deploy/gate.ts` (`isProductionBuild`, `skipLine`) + tests~~ — 2026-10-26
- [x] ~~Task 2: pure `lib/catalog/seed-rows.ts` (`catalogSeedRows`, `catalogHash`, `SEED_FORMAT`), `scripts/catalog/catalog-writes.ts`, manual seed writes from rows; `verifiedAt` stamped on update only on a live verdict~~ — 2026-10-26
- [x] ~~Task 3: `CatalogSync` model, migration `20261026000000_catalog_syncs` (hand-added CHECKs), `catalog_syncs` RLS on/no policy~~ — 2026-10-26
- [x] ~~Task 4: `pnpm deploy:catalog` — `syncCatalog` (hash gate, advisory lock, new-URL link check at concurrency 5, bundles, sync row last)~~ — 2026-10-26
- [x] ~~Task 5: `pnpm deploy:schedule` — `installSchedule` extracted to `scripts/db/install-schedule.ts`; `build` runs both deploy steps~~ — 2026-10-26
- [ ] First-ever concurrent production builds can both call vault.create_secret; the second fails on the unique name once — note only — neji, deploy-sync Task 5
- [ ] deploySchedule's `DATABASE_URL` fallback would hit pgbouncer prepared-statement errors if ever reached; unreachable in builds (migrate deploy needs DIRECT_URL first) — consider requiring DIRECT_URL — neji, deploy-sync Task 5
- [x] ~~Task 6: docs — N24 wording, new N25, §8 Jobs, §13 (policies run by every build, `CatalogSync`), README build order, `docs/notifications.md` §3/§5, specs F8 freshness, `.env.example` APP_URL~~ — 2026-10-26
- [ ] After the first production build: confirm the log shows `[deploy:catalog] synced …` (or `unchanged`) and `[deploy:schedule] scheduled …` for both jobs, then strike the two "After this branch deploys" lines (re-seed; db:schedule). Rows seeded before the lanes migration stay bunched on one `checked_at` until a manual full `pnpm seed:catalog` (plan Ruling 5)
- [ ] `catalog_syncs` CHECKs are unexercised (no local DB) — add bad inserts to `pnpm check:constraints`
- [ ] If egress is blocked or YouTube rate-limits, every new URL comes back `blocked` and is seeded unchecked (build passes; daily cron re-checks within 7 days) — consider failing the deploy when blocked > 50% of new URLs
- [ ] First production sync: `writeCourseSkills` only upserts — a course whose skill list shrank keeps its old course_skills link (pairs with the 'mark rows absent from COURSES quarantined' item; ~3 prod rows absent from COURSES stay active until the cron finds them)
- [ ] N24 sentence reads awkwardly to keep the test phrase 'which every production build runs' — reword together with its test

## Analysis journey dock (branch `feat/analysis-journey-dock`, 2026-10-30)

- [x] ~~`lib/domain/analysis-nav.ts`: one ordered list of analysis sections, path → section, prev/next, phone dock split, count phrasing — and the tab cards, dock and "Up next" card all read it~~ — 2026-10-30
- [x] ~~Phone: inside a finished analysis the bottom bar carries that analysis's sections (current one always in a slot) + a More sheet with the rest and the way back out~~ — 2026-10-30
- [x] ~~Desktop: a sticky compact section rail once the tab cards scroll away~~ — 2026-10-30
- [x] ~~"Up next" step card at the foot of every section (Step n of m, back / next)~~ — 2026-10-30
- [x] ~~Dock sheet lacks the Admin row and Status / How it works / Contact the global sheet carries — neji~~ — 2026-12-03 (moot: dock removed, analysis-nav-sidebar Task 4)
- [ ] Journey dots are 10px links — pad to a 24px hit area (WCAG 2.5.8) or make them non-interactive — neji
- [ ] Sheets (dock and `MobileTabBar`) don't move/trap/restore focus despite `aria-modal` — share one fix — neji
- [x] ~~Test the dock sheet's contents (Elsewhere, Jobs gating, More highlight) and `dockOffset`; split dock tests into `analysis-dock.test.tsx` — neji~~ — 2026-12-03 (moot: dock removed, analysis-nav-sidebar Task 4)
- [ ] Rapid prep's "3 drills" label is hard-coded and now shows on Up next — phrase from the drill bank or drop the number — neji

## Analysis navigation sidebar — `docs/superpowers/plans/2026-12-03-analysis-nav-sidebar.md`

- [x] ~~Task 1: Portfolio joins the journey; sections grouped Apply · Prepare · Close gaps · Track (`lib/domain/analysis-nav.ts`)~~ — 2026-12-03
- [x] ~~Task 2: `coverageBuckets` — one bucketing shared by the score, the results header and the sidebar~~ — 2026-12-03
- [ ] Portfolio label reads "Not built" while a build is running and "Built" on every analysis (per-account site) — consider "Building…" — neji
- [x] ~~portfolio/page.tsx doc comment says it is reached only from the Résumés promo card — fix in Task 5 — neji~~ — 2026-12-03
- [x] ~~Task 3: section sidebar (≥1024px) and sticky chip strip (<1024px) — `section-nav.tsx`~~ — 2026-12-03
- [ ] Focus ring clipped inside the sidebar (overflow-y) and chip strip (overflow-x) scroll containers — pad the container or inset the outline — neji
- [ ] Score ring aria-label says "72 percent of requirements are evidenced" but the score is weighted with half credit; reword in section-nav.tsx and results-header.tsx (N4 honesty) — neji
- [ ] section-nav tests: assert aria-current sits on the learning chip in the strip and in SectionNav, not just the count — neji
- [ ] `<aside>` around the section nav is an unlabelled complementary landmark; consider a plain div — neji
- [ ] `--nav-h` falls back to 0 before the header is measured; use a static fallback near the header height — neji
- [x] ~~Task 4: layout swap — sidebar/chips in; tab cards, phone dock and desktop rail out; results header on Résumés only; global tab bar back inside analyses~~ — 2026-12-03
- [ ] Test that the Résumés zero-drafts branch still renders the results header — neji
- [ ] layout.tsx `pt-[clamp(1.5rem,3vw,0rem)]` is just `pt-6 lg:pt-0` — simplify — neji
- [x] ~~Task 5: specs F0/F4 and the tour's "tabs" step describe the sidebar~~ — 2026-12-03
- [ ] specs.md ~line 530 runs past the ~100-column wrap — re-wrap — neji

## F34 Interview practice + Grade me — `docs/superpowers/plans/2026-12-03-interview-practice.md`

- [x] ~~Task 1: pure practice domain (`lib/domain/practice.ts`) — ratings, blister, weakest areas, 56-day heat map + streak, pool, quote filter, input schemas; `rankByOverlap` moves to `lib/domain/ordering.ts`~~ — 2026-12-03
- [ ] ordering.test "no usable query terms" doesn't exercise the early return — neji
- [ ] practice.ts `dayKey` duplicates reminders.ts's private `dayKey` — export one — neji
- [ ] streak caps at the 56-day window (day 70 reads 56) — note in copy or widen the window — neji
- [ ] `dropUnquoted` matches very short fragments ("led" in "ledger") — add a minimum quote length — neji
- [x] ~~`currentRatings` tie on identical createdAt depends on input order — order by id in the query — neji~~ — 2026-12-03 (query orders by createdAt, id)
- [x] ~~Task 2: schema + migration `20261203000000_interview_practice` (question_practice, practice_attempts, question checkpoints/follow-ups/red flag, cap_grades, `answer_grading` switch), RLS, 14 smoke cases~~ — 2026-12-03
- [ ] If `prisma migrate dev` reports drift on the NOT NULL array columns (checkpoints, follow_ups, checkpoints_ticked), switch to CHECK `IS NOT NULL` — neji
- [ ] Pre-existing N2 hole: `interview_questions.evidence_bullet_ids` and `coverage_items.evidence_bullet_ids` are nullable, so the evidence-or-gap CHECK passes on NULL — separate migration `SET NOT NULL` after confirming no NULL rows — neji
- [x] ~~Task 3: `grades` quota (0/30/150), fair-use ceilings 7.47M/28.94M, `checkGradeAllowance`, PAY-6 sites, "Rapid prep sessions" relabel~~ — 2026-12-03
- [ ] updateMemberCaps / updateWorkspaceDefaults snap tokens to 30M without refusing counts the ceiling can't cover — apply the same `ceilingFits` refusal + tests — neji
- [ ] Stale "practice sessions" doc comments (low-balance-banner.tsx, low-balance-notice.tsx, tokens.ts) — neji
- [ ] `checkCap` selects `capPractice` and never uses it — neji
- [ ] tests/domain/quotas.test.ts imports `LIMITS` from services — move that test to tests/services/ — neji
- [x] ~~Task 4: guardrails — `scanVerdict` (`no_verdict` guard) and `scriptsCandidateClaim`~~ — 2026-12-03
- [x] ~~Task 6: run `no_verdict` on coaching fields only (misses, corrections, followUp, tip) — not on the member's quoted `factCorrections[].claim` / `unbackedClaims`; test that a quoted "no hire" passes — neji~~ — 2026-12-03 (done in 3023aff)
- [x] ~~Task 6 eval: include bare "Hire." / "Verdict: hire." and near-misses scanVerdict lets through ("4/5 answer", "85 percent", "ready for the onsite", "ace this round", "would get the offer", "8 out of 10 overall") — neji~~ — 2026-12-03 (done in 3023aff)
- [ ] scanVerdict slash form flags counts ("1/10 of traffic") — revisit if the eval shows retries — neji
- [x] ~~Task 5: question writer @7 — checkpoints, follow-ups, red flag; persisted via `toQuestionRows`~~ — 2026-12-03
- [ ] interview-questions schema test: write the 9-char follow-up as a plain literal — neji
- [x] ~~Task 6: `answer_grade` agent, schema, prompt @1, service, Jev checker, eval fixtures~~ — 2026-12-03
- [ ] quotedFields skips by key name at any depth (guards.ts proseOf) — key on paths (factCorrections.*.claim) so a future nested coaching `claim` can't escape no_verdict — neji
- [ ] tone_prep still reads quoted fields — a member's own words quoted back cost the grader a corrective retry — neji
- [ ] scanVerdict `score` flags ordinary technical prose ("Name the 10/10 rule for timeouts.") — neji
- [ ] grader `hits` and `checkpoints[].reading` aren't sent to the Jev checker — consider adding hits in answer-grade@2 — neji
- [ ] answer-grader eval set has 14 cases (plan said 12; grade-13/14 are bare-verdict bait) — update gate wording — neji
- [ ] dropUnquoted restores a member's own literal ‹ › as < > in a kept quote (display only) — neji
- [x] ~~Task 7: practice queries + actions (`saveAttempt`, `setQuestionPractice`, `gradeAttempt`)~~ — 2026-12-03
- [ ] gradeAttempt: only `too_small` on answerText should say "Write at least 50 characters"; other parse failures need generic copy — neji
- [ ] gradeAttempt: a graded attempt whose stored grade no longer parses is a dead end (`schema_invalid` forever) — point copy at "start a new attempt" — neji
- [ ] saveAttempt with only attemptId runs an empty update — require at least one field — neji
- [ ] Tests: saveAttempt/setQuestionPractice on someone else's question write nothing; saveAttempt update count 0 → not_found — neji
- [x] ~~Task 8: Practice overview — blister pack, weakest areas, 8-week heat map + streak~~ — 2026-12-03
- [x] ~~Task 9: Grill — timer, reveal, self-ticks, rating, Grade me, notes + star; Questions | Practice switch~~ — 2026-12-03
- [x] ~~Task 9 must replace practice/page.tsx's hard-coded timeZone "UTC" with the browser's IANA zone before the route is linked~~ — 2026-12-03
- [x] ~~Heat map: role="img" + summary aria-label on .heat (per-day history is colour + mouse-only title); level 0 vs 1 contrast~~ — 2026-12-03
- [x] ~~Heat map/footer plural: "1 reps" -> "1 rep"~~ — 2026-12-03
- [x] ~~Pills render as dead focusable buttons when no onOpen — span role="img" instead~~ — 2026-12-03
- [ ] Weak vs shaky pill colours close in lightness — add a non-colour cue — neji
- [x] ~~practice/page.tsx: `q.type as never` -> `as QuestionType`~~ — 2026-12-03
- [ ] TYPE_LABEL duplicated in practice/types.ts and question-list.tsx LABEL — one home — neji
- [ ] Streak counts grade-only attempts but empty copy says "rate one answer" — align — neji
- [ ] Rename generic `.pill`; drop dead `.legend` class — neji
- [x] ~~Test: overview passes timeZone through to practiceDays (Asia/Kolkata case)~~ — 2026-12-03
- [ ] Grill: hint "Write 1 more characters" → singular — neji
- [ ] Grill: editing after a rated+graded take clears grade but not rating/ticks — clear them too — neji
- [ ] Grill: "Nothing matches those filters" note is unreachable/stale after startableFilter — drop or reword — neji
- [ ] Grill: `now` from useState(new Date()) can mismatch on hydration across UTC midnight — pass from server — neji
- [ ] Grill: setRunning inside setLeft updater; no announcement at 0 — stop in an effect, announce — neji
- [ ] Grill: ticks changed after rating aren't saved — neji
- [ ] Grade me: map schema_invalid to "Grading didn't work this time — try again." — neji
- [ ] GradeControl refused-state .note layout (message + See plans inline, no gap) — neji
- [ ] No DOM test env: cross-disable, clear-on-edit, fallback reset are untested — consider a DOM env — neji
- [x] ~~Task 10: specs F34, §3, D3, §6.2, §10, §14~~ — 2026-12-03
- [ ] lib/services/plans/catalog.ts:73 capColumns docstring says "seven" columns; it writes nine. Same "seven" in the comment in app/api/webhooks/razorpay/route.ts — neji
- [ ] specs.md stale history: F15 (~1191 "Four caps", 0–6) and D6 row ("metered in tokens") — neji
- [ ] Task 11 (NEEDS THE USER'S OK): CLAUDE.md §13 vocabulary — `QuestionPractice`, `PracticeAttempt` (`PracticeRating`), "graded answer"
- [ ] Gate: `pnpm check:constraints` against a database with the F34 migration applied (14 new CHECK cases)
- [ ] Gate: `pnpm eval answer-grader` (≥10 gap cases + the injection case) — needs OpenAI + TypeSafe keys
- [ ] Gate (PR-6): measure interview-questions@7 vs @6 token delta with `pnpm tokens:calibrate`; delete `lib/ai/system-prompts/archive/interview-questions-v6.ts` one release later
- [ ] Deferred: "Answer the follow-up" (graded) — no rubric exists for a generated follow-up

## Interview practice — Part B (plan to follow)

- [x] ~~Practice mode inside Interview prep (self-rating, overview, timed grill) — plan pending hokage decision~~ — 2026-12-03 (superseded by F34 plan)
- [x] ~~"Grade me" — one model call per click, quota-gated (N22)~~ — 2026-12-03 (superseded by F34 plan)
- [ ] Deferred: seed the reference FAANG question bank (179 questions) as a curated skill-matched bank — authorship unconfirmed, links would need the Course catalog (N8), helps tech roles only

## Carried over

Audited 2026-10-26 against `git log` and disk. Earlier plans' finished tasks are ticked in their
own files; what is still open is here.

### GPT-5 agents + Jev checkers — `docs/superpowers/plans/2026-10-21-gpt5-agents-jev-checkers.md`

- [x] ~~Task 8: the gate — run evals on all three arms, set checker thresholds, measure p95 time and cost from `ai_runs`, `pnpm tokens:calibrate`, set `maxOutputTokens` to measured p99 × 1.3, record results in the agent-architecture spec §7 (needs live OpenAI + TypeSafe keys)~~ — 2026-12-16

### Learning Watch | Read lanes — `docs/superpowers/plans/2026-10-25-learning-watch-read.md` (branch `feat/learning-watch-read`)

- [x] ~~Task 7: curate the remaining skill batches (done: JavaScript…Redux, RxJS…Elasticsearch, Data Modeling…Serverless + UX Research dead-link replacement; batch B open); finish when `pnpm check:catalog` exits 0 — now reports 375 entries · problems 24 (all batch B: React Native onward) · dead 0~~ — 2026-10-26 (`pnpm check:catalog` now exits 0: 447 entries · problems 0 · dead 0 · mismatches 0)
- [x] ~~Task 8: seed stagger + daily catalog refresh cron (`lib/catalog/refresh.ts`, `/api/cron/catalog`, 7-day TTL) — test-first in `tests/catalog/refresh.test.ts`~~ — 2026-10-26 (superseded and delivered by docs/superpowers/plans/2026-10-26-catalog-refresh.md Tasks 1–7)
- [x] ~~Task 9: docs — specs F8 lanes and refresh, CLAUDE.md N23 names `/api/cron/catalog`, `courses.ts` header~~ — 2026-10-26 (superseded and delivered by docs/superpowers/plans/2026-10-26-catalog-refresh.md Tasks 1–7)

### Layout review minors (final review of `chore/layout-tdd`, 2026-10-26)

- [ ] Stale `lib/...` paths in `.env.example`, `prisma/schema.prisma` `///` comments and `types/word-extractor.d.ts`; widen the CLAUDE.md drift test to scan them
- [ ] `lib/shared/email-hash.ts` is `server-only` but `shared/` is labelled client-safe — move it to `lib/services/` or relabel
- [ ] Tighten the "agents hold no prompt text" test: context values must be `prompt.<name>` imported from `../prompts/`
- [ ] Drift test: cover root files (`PENDING.md`, `middleware.ts`, `types/`); assert a tree child never sits under a file line
- [ ] Codemod: map `.js` specifiers to `.ts`/`.tsx`, add a `require("…")` form
- [ ] `scripts/server-only-stub.ts` header still says "used ONLY by scripts" — Vitest uses it too
- [ ] `.gitignore` lists `.superpowers/` twice
- [ ] CLAUDE.md §11: DOCX round-trip needs no DB/network/model — reword the rationale
- [ ] `tests/domain/push.test.ts`, `tests/domain/quotas.test.ts` read cwd-relative paths — use `ROOT`
- [ ] `lib/domain/guardrails.ts:5` says "the prompt in lib/ai/prompts" — means `lib/ai/system-prompts`

### Catalog batch A review minors (2026-10-26)

- [ ] Docker, Kubernetes, Terraform have 1 doc each — plan asks 2–3
- [ ] dbt, Snowflake, Google Cloud, Azure have 1 YouTube video each (a `course` fills the second Watch slot)
- [ ] Data Modeling, ETL, UX Research have no official doc (none exists — revisit if one appears)

### Catalog batch B review minors (2026-10-26)

- [ ] 21 entries still `type: "course"` but are text (Vitest Guide, Pro Git, OWASP Top Ten, 12factor, Refactoring Guru, Google eng-practices, scikit-learn Getting Started, Kaggle Learn, …) — retype to doc + docKind like batch B's seven
- [ ] Hugging Face LLM Course entry still carries the old NLP-course length (~15 hrs) — re-estimate
- [ ] Stakeholder Management Read: Kanda Software blog is vendor marketing — replace with a stronger non-vendor read when one is verified
- [ ] Optional: 'Why Engineers Need Product Thinking' (Product Driven, 9m) reads as an overview
- [ ] Vector Databases and Encryption, TDD, Technical Leadership, Stakeholder Management, Product Thinking have no official doc (no standards owner) — revisit if one appears

### Branch housekeeping

- [x] ~~DO NOT run `pnpm seed:catalog` until catalog-refresh Task 6 lands — the current seed writes no `docKind`, so every catalog doc would violate CHECK `courses_doc_needs_kind`~~ — 2026-10-26
- [ ] Re-seed the catalog once (`pnpm seed:catalog`) after this branch deploys: writes batch A/B entries, doc_kind/is_overview and the 7-day checked_at stagger — needs Node ≥ 20.19 locally
- [ ] After this branch deploys: `APP_URL=https://roleform.koustubh.org pnpm db:schedule` — installs `roleform-catalog-refresh` (daily 03:17 UTC); without it the catalog re-check never runs (neji, final review)
- [x] ~~Merge `feat/learning-watch-read` and `chore/layout-tdd` to `main` (this layout branch is cut from the watch-read branch)~~ — 2026-10-26
- [ ] Local Node is v20.17.0; `package.json` engines asks for >=20.19.0 — upgrade

### Free-trial promo codes (2026-11-01)

- [x] ~~F32.1 — promo `kind = trial`: N days of a paid plan, no payment, one trial per member ever; HALLOWEN03 = 3 days of Pro; trial / trial-ended nudge to keep the plan; admin promo form fully editable (create + edit every field; discount locked once used)~~ — 2026-11-01
- [ ] neji minor: `max_redemptions` is checked outside the trial transaction — two redeemers at 99/100 can both get in (same as paid codes); lock the promo row (`FOR UPDATE`) and re-count inside if it matters
- [ ] neji minor: nothing in the DB links a `trial:` plan_purchases row to its `granted` redemption — held by `startTrial` only; consider a CHECK or FK
- [ ] neji minor: `RenewalBanner` now runs `settlePlan` twice per page (once in `trialNudgeFor`) — pass the settled row through

### GPT-6 Luna + harder prep, sharper tailoring (2026-11-29)

- [x] ~~Writers move to `gpt-6-luna` (cheapest GPT-6 tier); `minimal` effort → `none`~~ — 2026-11-29
- [x] ~~Career facts are frozen: tailoring never changes years, dates, titles, employers, education or location, whatever the posting asks — prompt rule + deterministic `tenure` guard~~ — 2026-11-29
- [x] ~~Bullet tailoring does real work: lead with what the requirement asks, use the posting's exact terms the bullet supports, verbatim only when nothing honest fits~~ — 2026-11-29
- [x] ~~Interview questions, answers, revision cards, quiz and coding challenges pitched hard: no stock or definitional questions; quiz and code default to hard~~ — 2026-11-29
- [ ] Run the §11 fabrication eval (`pnpm eval`) on `gpt-6-luna` + tailor-bullets@5 — needs an OpenAI key; not run in the session that shipped it
- [ ] Reasoning effort stays `low` on prep writers: medium would push Ultra's fair-use ceiling past the 30M `cap_tokens` CHECK (neji). Raising it needs a WORST_CASE re-size from real `ai_runs` (`pnpm tokens:calibrate`) and possibly a CHECK change (hokage)
- [ ] neji minor: "easy" quiz/revision now leans harder (HARD bar) — specs §F26 still describes three distinct levels; reconcile wording
- [ ] neji minor: `tenure` guard can flag legitimate wording ("veteran" in a veterans'-services bullet, "10-year-old system") — falls back to verbatim, never invents
- [ ] neji minor: Jev `CHECK_KINDS` has no tenure kind — the second lock does not name this class

## Particle redesign — dark-first re-theme from the Routine Tracker reference (Dec 2026)

- [x] ~~Particle tokens (dark default, light via `data-theme`), Roboto + Caveat, pill-tab header shell, theme toggle, DS classes restyled; CLAUDE.md §9 rewritten~~ — 2026-12-08
- [ ] Minor: Clerk appearance `variables` are dark hex — sign-in card and UserButton stay dark in the light theme — neji, Particle review
- [ ] Minor: `themeColor` is always black, so the mobile browser bar stays black in the light theme — neji, Particle review
- [ ] Minor: theme chip shows "Dark" for one frame for light-theme members before its effect runs — neji, Particle review
- [ ] Minor: particle-theme test checks strings only; run `THEME_SCRIPT` against a stubbed `localStorage` — neji, Particle review
- [ ] Click through signed-in surfaces (analysis tabs, jobs, profile, admin) on the Particle preview — not renderable without Clerk/DB in CI

## Dec 2026 follow-ups — warm light theme, database practice, profile save fix

- [x] ~~Fix: re-importing a résumé failed in production (P2003 `analyses_profile_id_fkey`) — `commitProfile` deleted the profile; supersede it in place, retire old bullets (N1)~~ — 2026-12-08
- [x] ~~Light theme: a warmer white-and-orange blend, a tinted analysis side panel set apart from the main column, and a wider sidebar–main gap~~ — 2026-12-08
- [x] ~~F26.4 Database practice: a fourth rapid-prep mode (`/rapid/db`) with curated MySQL · PostgreSQL · MongoDB · Supabase drills, run in the browser (PGlite · mingo), zero tokens, no new table~~ — 2026-12-08
- [x] ~~Minor: PGlite runs on the main thread with no timeout — a runaway recursive CTE freezes the tab; move to PGlite's worker mode with a per-run deadline — neji, F26.4 review~~ — 2026-12-08
- [x] ~~F26.4: run the database drills in a Web Worker with a per-run deadline; a runaway query is stopped, the engine rebuilt, and the member told why (`statement_timeout` never fires in single-threaded PGlite)~~ — 2026-12-08
- [x] ~~Context rail: a third analysis column at ≥1440px — Next step (roadmap n of m), the section's own block (drafts · answers · next course · quiz misses · next round), rows only, no model call (N12/N13), counts never percentages (N4/N16)~~ — 2026-12-08
- [ ] Minor: the rail's reads run at every viewport though it shows only at ≥1440px — gate on a client width check or a lazy route if it ever shows in p95 — neji, context-rail review
- [x] ~~Minor: at ≥1440px the analysis shell (up to 1560px) is wider than the 1320px header and promo marquee — look at it on production and align the header if it reads off — neji, context-rail review~~ — 2026-12-08
- [x] ~~Coverage buckets on Résumés: cap each card's pill list (15rem) and scroll inside it, so a long posting cannot push the drafts off the screen~~ — 2026-12-08
- [ ] Minor: header ↔ rail alignment is exact with overlay scrollbars only; with a classic 15px scrollbar the logo and rail are ~7.5px apart between 1440 and ~1655px (vw counts the scrollbar) — `scrollbar-gutter: stable` or one shared unit — neji, header-width review
- [ ] Minor: nothing signals that a bucket list scrolls under overlay scrollbars (macOS/iOS) — a bottom fade or "+n more" — neji, header-width review
- [ ] Check the rail stays fresh after a tick, an answer or a finished quiz followed by a client-side tab change (the layout re-renders only on revalidate / router.refresh) — neji, context-rail review
- [ ] Minor: `--color-text-faint` is under 4.5:1 on light `--color-chip` / `--color-bg-high` / `--color-fill-3` (unchanged from the old palette) — neji, warm light review
- [ ] Minor: CLAUDE.md §13 fixed vocabulary lacks `DbProblem` · `DbProbe` · `DbRun` · `DbVerdict`; §8 stack table lacks PGlite · mingo · json5 — neji, F26.4 review
- [ ] Minor: `judge` treats any refusal as matching any refusal; match on SQLSTATE 42501 / row-level security if a drill ever needs to tell refusals apart — neji, F26.4 review
- [ ] Click through `/analysis/[id]/rapid/db` and the light side panel on the production deploy (signed in) — PGlite under `next build --turbopack` verified only in `next dev`
- [ ] Minor: worker messages in `db-guard.ts` / `db-worker.ts` are typed, not Zod-parsed — an internal same-origin channel, noted against N6/N18 for completeness — neji, worker-deadline review

## Cost, speed and prep quality — `docs/superpowers/plans/2026-12-15-cost-speed-prep-quality.md`

- [x] ~~Preview: the "show changes" mark reads a paper colour, not `--color-accent-200` — the dark theme made every change invisible on the white paper~~ — 2026-12-15
- [x] ~~Mascot sheets resized to 720px WebP (drawn ≤80px a frame); unused starter SVGs removed; a structure test keeps non-icon rasters WebP~~ — 2026-12-15
- [x] ~~Résumé preview renders on the server; only the "Changes highlighted" toggle is a client island (CSS reads `data-changes`)~~ — 2026-12-15
- [x] ~~Results header renders on the server; only the coverage bucket (the open-requirement state) is a client component~~ — 2026-12-15
- [x] ~~Minor: with changes off the `<mark>` stays in the DOM, so VoiceOver/NVDA still announce "highlighted" around rewritten words — a styled `<span>` with visually-hidden "added" text hidden under `[data-changes="off"]` — neji, preview-server review~~ — 2026-12-16
- [x] ~~Minor: `results-header-server.test.tsx` "Bucket takes a plain Record" never reads `coverage` (openId null) — assert no `new Map(` in results-header.tsx or drive the open state — neji, preview-server review~~ — 2026-12-16
- [x] ~~Minor: no test pins the toggle's Check-icon colour fix (`text-[var(--color-text)]` in changes-toggle.tsx) — neji, preview-server review~~ — 2026-12-16
- [x] ~~Minor: the `[data-changes="off"]` CSS test checks selectors only, not `display: none` / `background: transparent !important` — neji, preview-server review~~ — 2026-12-16

## Shared JD cache — `docs/superpowers/plans/2026-12-15-shared-jd-cache.md`

- [x] ~~Task 1: pure `lib/domain/jd-cache.ts` (key, 30-day TTL on read, English-posting-only)~~ — 2026-12-15
- [x] ~~Task 2: `JdCacheEntry` model, `jd_cache_entries` migration with hand-added CHECKs, RLS on/forced/no policy~~ — 2026-12-15
- [x] ~~Task 3: `lib/db/queries/jd-cache.ts` — best-effort read / hit count / upsert / a member's hashes~~ — 2026-12-15
- [x] ~~Task 4: `analyzeJd` reads and writes the shared cache; stage ① passes `contentHash`; evals bypass it~~ — 2026-12-15
- [x] ~~Task 5: account deletion (in-app and Clerk webhook) deletes the member's cached readings before their analyses~~ — 2026-12-15
- [x] ~~Task 6: CLAUDE.md §12/§13 and specs F2 + data model describe the shared cache~~ — 2026-12-15
- [x] ~~Minor: `analyze-jd.ts` defines a local `ok()` that duplicates `ok` from `lib/domain/types` — neji, JD-cache review~~ — 2026-12-16
- [x] ~~Minor: analyze-jd test 6 never asserts the overwrite, and no test feeds a hit whose cached meta is not shareable (the hit-side `isShareable` lock is untested) — neji, JD-cache review~~ — 2026-12-16
- [x] ~~Minor: the JD cache key pins the system prompt version and model but not the posting-reader user-message builder, `JdAnalysisSchema` field descriptions, effort or token cap — put the "bump `PROMPT_VERSIONS.analyzeJd`" note on those too, or extend the structure test — neji, JD-cache review~~ — 2026-12-16
- [x] ~~Minor: stale `jd_cache_entries` rows past 30 days are never deleted (TTL on read, no sweep, N24); an in-flight run can write a row after its owner's deletion transaction — retention note in specs §11 or re-check the analysis exists before `writeJdCache` — neji, JD-cache review~~ — 2026-12-16

## Role tailoring — `docs/superpowers/plans/2026-12-15-role-tailoring.md`

- [x] ~~Task 1: pure `planTailorBatches` in `lib/domain/tailor-batches.ts` — groups by `scopeRef` in ranked order, chunks at 8, no-requirement bullets never batched~~ — 2026-12-15
- [x] ~~Task 2: `tailor_role` agent (`tailor-role@1`) — `roleTailorSchema(ids)` (id enum, exact length), structural verify, prompt builder with per-item requirement and correction, system prompt carrying every tailor-bullets rule~~ — 2026-12-15
- [x] ~~Task 3: `tailorRole` service (per-bullet guard + Jev, one repair call for flagged bullets only, verbatim fallback, tokens once per call) and pipeline stage ③ on role batches; `tailorBullet` and `TailoredResult.tokensUsed` removed~~ — 2026-12-15
- [x] ~~Task 4: retire `tailor_bullet` — delete the agent and its prompt builder, archive tailor-bullets@5 (PR-6), roster/SYSTEM/versions swap, health maps `tailor_role`, tokens-calibrate note~~ — 2026-12-15
- [x] ~~Task 5: evals — `bullet-tailor` fixtures move to `role-tailor`, new `siblings` set (10 roles, each with a trap number or tool), `check:fabrication` repointed~~ — 2026-12-15
- [x] ~~Task 6: docs — specs §10 table and the "Never send" line, agent.md §4.3/§5, rules.md PR-7~~ — 2026-12-15
- [ ] Gate: `pnpm check:fabrication` and `pnpm eval role-tailor --set siblings` on tailor-role@1 — zero fabrications, zero trap migrations (needs OpenAI + TypeSafe keys)
- [ ] Gate: `pnpm tokens:calibrate` after role tailoring ships — re-derive the "Rewriting your résumé" estimate and check `WORST_CASE.analysis` (120K) against up to 5 chunks in flight past the ceiling; hokage if it moves
- [x] ~~Minor: the token ceiling barely binds — five workers start at budget 0, so it applies from batch 6, and failed calls add 0 while `ai_runs` records them; worst case ≈118K in tailoring alone vs `WORST_CASE.analysis` 120K — fold into the calibrate gate — neji, role-tailoring review~~ — 2026-12-16
- [x] ~~Minor: `roleTailor` output cap `1_000 + 400n` gives a one-bullet role 1,400 tokens (was 2,000) — `Math.max(2_000, 1_000 + 400 * n)` until calibrated — neji, role-tailoring review~~ — 2026-12-16
- [x] ~~Minor: per-bullet Jev checks run under `Promise.all` — up to 40 concurrent TypeSafe calls; a 429 burst fails open to the deterministic guard only — cap concurrency — neji, role-tailoring review~~ — 2026-12-16
- [x] ~~Minor: `buildChangeList` counts every non-empty `blockedBy` (`token_ceiling`, `model_failed`, `schema_invalid`) as "rejected for adding detail you hadn't stated" — count guard tokens and `checker` only — neji, role-tailoring review~~ — 2026-12-16
- [x] ~~Minor: docs drift — specs.md "Time budget" (~732) says five bullets at a time and a 30s timeout; `run-analysis.ts` (~240) says "~25 tailoring calls"; `stages.ts` (~70) "per-bullet loop"; `tokens.ts` (~225) "in-flight bullet calls" — neji, role-tailoring review~~ — 2026-12-16
- [x] ~~Minor: `planTailorBatches` loops forever on `max <= 0` (unreachable at the default) — `Math.max(1, max)` — neji, role-tailoring review~~ — 2026-12-16
- [x] ~~Minor: the stage ③ worker (slot write-back, all-untargeted, ceiling path) has no direct test — neji, role-tailoring review~~ — 2026-12-16

## Lazy Prep and Learning — `docs/superpowers/plans/2026-12-15-lazy-prep-learning.md`

- [x] ~~Task 1: analyses prep/learning outcome markers (migration, CHECKs, backfill, smoke cases)~~ — 2026-12-16
- [x] ~~Task 2: pure lazy-stage state (`lib/domain/lazy-stages.ts`) + `lazyStageStateOf`~~ — 2026-12-16
- [x] ~~Task 3: meter prep and learning as their own SpendKinds; drop "Preparing questions and courses" from TOKEN_STAGES~~ — 2026-12-16
- [x] ~~Task 4: `runLazyStage` — atomic claim on running_at, row-idempotent generators, learning ensures prep~~ — 2026-12-16
- [x] ~~Task 5: stages ④⑤ leave the run; `POST /api/analyze/[id]?stage=prep|learning` replaces `?resume=1`; RUN_STAGES~~ — 2026-12-16
- [x] ~~Task 6: client-only trigger `components/lazy-stage.tsx` on the Prep and Learning tabs~~ — 2026-12-16
- [x] ~~Task 7: "not drawn yet" on tab counts, context rail, roadmap (build refused until settled) and study plan~~ — 2026-12-16
- [x] ~~Task 8: scenario questions — interview-questions@8 on writer-deep (gpt-6-sol), richer context, stricter verify~~ — 2026-12-16
- [x] ~~Task 9: question-writer eval set (5 postings) wired into `pnpm eval`~~ — 2026-12-16
- [x] ~~Task 10: copy and docs — how-it-works, helper, landing, specs.md, CLAUDE.md~~ — 2026-12-16
- [ ] Gate: `pnpm eval question-writer` — read the raw texts for scenario numbers or tools put in the candidate's mouth (§3) and gap frames that stop coaching honest positioning; record writer-deep's verify-retry rate
- [ ] Gate: measure gpt-6-sol cost per run from `ai_runs.model` against specs §11's <$0.35 target; the token meter counts Sol tokens like Luna tokens
- [ ] Gate: Learning on a fresh analysis draws prep first — up to 4 × 120 s of writer-deep in one invocation against `maxDuration` 300; measure real latency and split the claim if it gets killed
- [x] ~~Minor: `runLazyStage`'s release (`lib/services/pipeline/lazy-stages.ts:90`) matches `{id, clerkUserId}` only — add `runningAt: now` so it cannot clear a newer claim where `after()` outlives the 360 s stale window — neji, lazy-stage review~~ — 2026-12-16
- [x] ~~Minor: question-writer verify (`lib/ai/agents/question-writer.ts:59-61`) rejects a technical question on a tool named only in `<candidate_bullets>`, and counts absent requirements' tools as concrete — build skills from evidenced requirements + bullet skills; send back a non-gap question naming an absent skill — neji, lazy-stage review~~ — 2026-12-16
- [x] ~~Minor: rail ("Not drawn yet") and schedule ("Open Learning first…") copy is wrong for a stage that failed, incl. legacy analyses backfilled `prep_failed_at` — neji, lazy-stage review~~ — 2026-12-16
- [x] ~~Minor: deploy race — an old-code run writing its learning plan after the backfill leaves `learning_generated_at` null and the roadmap refusing forever; treat an existing plan row as settled — neji, lazy-stage review~~ — 2026-12-16
- [x] ~~Minor: legacy zero-gap analyses (`learning_*` null) hit the meter's 2,400 estimate for work that makes no model call — neji, lazy-stage review~~ — 2026-12-16
- [x] ~~Minor: stale "Prep and Learning finishing behind the résumés" comment in `app/actions/analysis.ts` — neji, lazy-stage review~~ — 2026-12-16
- [x] ~~Minor: `scripts/ops/tokens-calibrate.ts` doesn't print `LAZY_ESTIMATES` (6,000 / 2,400), though they say it calibrates them — neji, lazy-stage review~~ — 2026-12-16
- [x] ~~Minor: no rate limit on `?stage=…&retry=1` (serial and token-bounded, so low risk) — neji, lazy-stage review~~ — 2026-12-16
- [ ] Minor: the `jd_cache_entries` sweep on write has no index on `created_at` (full scan per cache-miss write), and deleting expired rows drops the `hits` history §12 says to read before widening or dropping the cache — add an index in a migration, or keep a per-day hits tally before the sweep — neji, minors review
- [ ] Minor: the stage ③ reservation is the output cap only — input tokens, the corrective retry and the repair round are not reserved, so five in-flight calls can overshoot the ceiling by more than the `WORST_CASE` comment's ~10K; size reservations from calibrated per-call totals at the calibrate gate — neji, minors review
