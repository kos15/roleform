# AI output audit plan

**Goal.** Interview questions that sound like an interviewer, in a fixed mix of rounds, and fewer wasted tokens per call.
**Architecture.** Pure rules (mix, voice, assembly, deck slice) live in `lib/domain`. Schemas are built per run from short refs (`B1`, `R1`), and the services map refs back to UUIDs. No migration, no new model call, no ceiling or quota change.
**Global constraints.** N1, N2, N6, N7, N11, N12, N16, N22; §10 file homes; §11 test first; §13 vocabulary; PR-6 archive and version bump; PR-7 fabrication eval.
**Baseline I re-ran.** 61 test files, 688 tests and typecheck, all green.

## Problems found in the design, and how this plan resolves them

1. **A style check could kill the Prep tab.** `retries: 1`, and a second `verify` failure returns an error, so `writeQuestions` throws and Prep degrades. *Fix:* voice is a new soft hook, `prefer`. It asks for one rewrite only, and the first usable result is kept if the rewrite is worse or fails (Task 1, step 4).
2. **Forced requirement refs create false bindings (N11).** `bindQuestion` treats `sourceRequirementId === requirement.id` as proof. A culture question that must name a requirement would name an unrelated one. *Fix:* the culture enum gets one extra value, `"none"`, stored as null. The prompt text is unchanged.
3. **In D4, the resource id did decide something.** If the scheduled primary dies mid-run, `build-plan` swaps in another resource, and the id lookup kept the old note off it. *Fix:* remember which course the note was written for (`stepNote`, Task 3).
4. **`unlocksBulletDraft` has `.min(20)` but is told to be `""` with no bullet.** The model is forced to write a draft the server throws away. *Fix:* drop the min, in D4.
5. **Shorter decks make `decks[0]` always the 10-minute slice.** Someone who built 45 minutes would open on 10. *Fix:* `slicedFrom` on `DeckView`; the screen opens on a built deck.
6. **Cost to know about, not fixed.** Six per-family copies grow the question schema from 2,085 to about 6,900 characters (measured, with no `.describe()`), about 1,200 estimated input tokens. The prompt grows by 587 characters. Short refs, 24 bullets and fewer output ids offset this. `$defs` reuse could shrink it, but needs a live call to prove, so it goes to PENDING.


## Ruling 1 (overrides Task 1 wherever they differ): one flat list, not one array per family

Six per-family copies would add ~1,200 input tokens to a call this work exists to shrink. Instead:

- `interviewQuestionsSchema({ mix, bulletRefs, requirementRefs })` returns
  `{ questions: item[12] }` with **one** item shape: `type` (z.enum of the types whose mix count > 0),
  `requirement` (z.enum of requirement refs + `"none"`), `evidence` (array of z.enum of bullet refs, may be
  empty), then `question, whyTheyAsk, frame, checkpoints, followUps (exactly 2), redFlag`. No `.describe()`.
- The mix is stated in `staticContext`, one line, zero counts left out:
  `Write exactly 12 questions: 3 technical, 2 system_design, 3 behavioral, 1 situational, 1 culture, 2 gap.`
- `assembleQuestions(questions, ids)` groups by `type` keeping the model's order, then the planned
  round-robin. `likely` is still the first four out. Same N2 drop rule. A gap that names a requirement
  which is not absent is kept (it is still a gap question).
- `prefer` (soft, one rewrite, first usable result kept) carries, joined: the count per type differs
  from the mix; a non-gap question has no evidence; three or more `voiceProblems`. `verify` (hard) keeps
  only the candidate-claim check.
- A new pure `mixProblem(mix, types): string | null` in `lib/domain/question-mix.ts` writes the count sentence.
- Prompt text changes from the design in two places only:
  - "There is one list per interview round, most likely question first. Each round has its own sound." →
    "Write exactly the number asked for each round, most likely first within a round. Each round has its own sound."
  - "- requirement: the ref this question probes." → `- requirement: the ref this question probes, or "none" when it probes no single one.`
- The planned sha256 for `generateQuestions` no longer applies; pin the new one after checking the text by eye.
- Task 4: `interview_questions` has one top-level field, `questions`. The register row also names `type`,
  `question`, `whyTheyAsk`, `frame`, `checkpoints`, `followUps`, `redFlag` in prose.
- Schema tests change to match: wrong length fails; a type with count 0 is not in the enum; `"B99"` fails;
  `"none"` passes; empty `requirementRefs`/`bulletRefs` still build.
- The `$defs` PENDING line is dropped.

## PENDING.md lines to add

Section `## AI output audit — docs/superpowers/plans/2026-12-22-ai-output-audit.md`

- [ ] Task 1: interview questions — mix, per-family schema, short refs, voice, Prep card shows follow-ups and red flag
- [ ] Task 2: worked answers — shape line, one follow-up set, short refs; grader bullets without ids
- [ ] Task 3: tailoring, learning plan, posting reader, coding challenge, shorter decks from longer ones
- [ ] Task 4: `docs/product/ai-audit.md`, `pnpm audit:ai`, `tests/structure/ai-audit.test.ts`
- [ ] Gate (needs keys): `pnpm check:fabrication` at zero on `tailor-bullets@6`, or revert (PR-7)
- [ ] Gate (needs keys): read 3 live question sets (senior engineer, intern, non-engineering) against the voice rules
- [ ] After a cycle: `pnpm tokens:calibrate`, then re-type `TOKEN_STAGES`
- [ ] Try `$defs` reuse for the six question families once a live call can prove the provider accepts it

---

### Task 1: Interview questions and the Prep card (D1)

**Files**
- Create: `lib/domain/question-mix.ts`, `lib/domain/question-voice.ts`, `lib/ai/prompts/refs.ts`, `lib/ai/system-prompts/archive/2026-12.ts`, `app/(app)/analysis/[id]/prep/push-on.tsx`
- Modify: `lib/ai/schemas/interview-questions.ts`, `lib/ai/agents/{define,question-writer}.ts`, `lib/ai/openai/run.ts`, `lib/ai/prompts/question-writer.ts`, `lib/ai/services/interview.ts`, `lib/ai/system-prompts/{generate-questions,versions,index}.ts`, `lib/domain/questions.ts`, `lib/services/pipeline/run-analysis.ts`, `app/(app)/analysis/[id]/prep/{page,question-list}.tsx`, `prep/types.ts`, `prep/practice/types.ts`
- Tests, new: `tests/domain/{question-mix,question-voice}.test.ts`, `tests/ai/{run,interview-service}.test.ts`, `tests/app/prep-push-on.test.tsx`
- Tests, changed: listed in step 7

**Interfaces produced**
```ts
// lib/ai/schemas/interview-questions.ts
export const QUESTION_TYPES = ["technical","system_design","behavioral","situational","culture","gap"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export type GeneratedQuestion;                       // z.infer of one item
export type GeneratedQuestions = Partial<Record<QuestionType, GeneratedQuestion[]>>;
export function interviewQuestionsSchema(a: { mix: Record<QuestionType, number>; bulletRefs: string[];
  requirementRefs: string[]; absentRefs: string[] }): z.ZodType<GeneratedQuestions>;
/** The server-assembled question: refs resolved, type and likely set by us. */
export type InterviewQuestionOut = Omit<GeneratedQuestion, "question" | "evidence" | "requirement"> & {
  type: QuestionType; text: string; likely: boolean; evidenceBulletIds: string[]; sourceRequirementId: string | null };
// lib/ai/prompts/refs.ts
export function refs(prefix: "B" | "R", n: number): string[];                       // ["B1","B2"]
export function refMap(prefix: "B" | "R", items: readonly { id: string }[]): Map<string, string>;  // ref → id
// lib/domain
export function isEngineeringTitle(title: string): boolean;
export function questionMix(a: { title: string; seniority: string | null; absentCount: number }): Record<QuestionType, number>;
export function voiceProblems(texts: string[]): { index: number; reason: "stock" | "stacked" | "long" | "opening" }[];
export function assembleQuestions(families: GeneratedQuestions,
  ids: { bullets: ReadonlyMap<string, string>; requirements: ReadonlyMap<string, string> }): InterviewQuestionOut[];
// QuestionWriterInput: jobTitle, company, seniority: string|null, mix, requirements, bullets, absentRequirementIds: string[]
```
`InterviewQuestionOut` keeps its name and home, so `lib/domain/practice.ts` does not change.

- [ ] **Step 0: archive first.** `archive/2026-12.ts` exports `SYSTEM_2026_12` with the six **current** texts (`generateQuestions`, `answerQuestion`, `tailorBullets`, `synthesisePlan`, `analyzeJd`, `codingChallenge`), importing `LAW, FACTS, STYLE, HARD` from `../shared`. Pin it in `tests/ai/system-prompts.test.ts` with the six hashes that test holds today for those keys. Tasks 2 and 3 do not touch this file again.
- [ ] **Step 1: failing pure tests.**
```ts
// question-mix — order: technical, system_design, behavioral, situational, culture, gap
const m = (title, seniority, absentCount = 5) => Object.values(questionMix({ title, seniority, absentCount }));
["mid","senior","staff","lead","director","unstated",null] → m("Backend Engineer", s) = [3,2,3,1,1,2]
m("Backend Engineer","junior") = [4,1,3,1,1,2];  m("Software Engineer","intern") = [4,0,3,2,1,2]
m("Product Manager","senior") = [3,0,4,2,1,2]
m("Backend Engineer","senior",1) = [3,2,3,2,1,1];  m("Backend Engineer","senior",0) = [4,2,3,2,1,0]
// every title × seniority × absentCount 0..3 sums to 12
// isEngineeringTitle true:  "Full-Stack Developer","SRE II","Solutions Architect","Data Scientist","Engineering Manager",
//   "Front End Lead","Software Engineer, Sales Platform","Backend Engineer – Recruiting Tools"
// false: "Sales Engineer","Pre-Sales Engineer","Business Developer","Developer Relations Manager","Developer Advocate",
//   "Technical Recruiter","Engineering Recruiter","Product Manager","Data Analyst","Engineered Wood Buyer",""
```
```ts
// question-voice
// the six quoted example questions from the system prompt → []
// "How would you ensure data quality?" → [{index:0,reason:"stock"}];  "Why Kafka? Why not SQS?" → stacked
// 46 words → long, 45 words → [];  three texts opening "Tell me about" → three "opening"; two → []
```
```ts
// tests/domain/questions.test.ts (rewritten): assembleQuestions
// 3/2/3/1/1/2 families → 12 out; types of out[0..5] = technical, system_design, behavioral, situational, gap, culture
// likely true for exactly indexes 0–3; out[6] is the second technical question
// evidence ["B1","B1","B2"] → ["u1","u2"]; requirement "R2" → its UUID; "none" → null
// a technical question whose refs all miss is dropped, not retyped; a gap with [] is kept; likely is still four
// toQuestionRows takes no requirementIdByText and copies sourceRequirementId through
```
- [ ] **Step 2: implement the pure half.** Regexes, tested against the titles above:
```ts
const ENGINEERING = /\b(?:engineer(?:s|ing)?|developers?|programmers?|architects?|sre|site reliability|dev(?:sec)?ops|ml ?ops|sde|swe|sdet|data scien(?:tist|ce)|machine learning|(?:full|front|back)[- ]?(?:stack|end)|(?:systems?|database) administrator|dba|tech(?:nical)? lead)\b/i;
const NOT_ENGINEERING = /\b(?:(?:pre-?)?sales (?:engineer|architect|developer)|sales development|business develop(?:er|ment)|developer (?:relations|advocate|advocacy|evangelist|marketing)|recruit(?:er|ers|ment)|(?:technical|engineering) recruiting|talent (?:acquisition|partner))\b/i;
```
`questionMix`: take the base row, `gap = Math.min(2, absentCount)`, then `spare = 2 - gap`: first spare to `situational`, second to `technical`.
`voiceProblems`: at most one reason per text, in the order stock, stacked (more than one `?`), long (more than 45 words), opening. Opening key is `t.toLowerCase().replace(/[^a-z0-9' ]+/g, " ")`, first three words, count of 3 or more. Stock: `how (would|do) you ensure`, `what strategies`, `describe your approach to`, `in the context of`, `(can|could) you elaborate`, `given our focus on`.
```ts
const LIKELY_ORDER: QuestionType[] = ["technical","system_design","behavioral","situational","gap","culture"];
// One round-robin gives both rules: its first four are "the first of each family, topped up with seconds".
export function assembleQuestions(families, ids) {
  const out: InterviewQuestionOut[] = [];
  const depth = Math.max(0, ...LIKELY_ORDER.map((t) => families[t]?.length ?? 0));
  for (let d = 0; d < depth; d++) for (const type of LIKELY_ORDER) {
    const q = families[type]?.[d];
    if (!q) continue;
    const evidenceBulletIds = [...new Set(q.evidence.flatMap((r) => ids.bullets.get(r) ?? []))];
    if (type !== "gap" && evidenceBulletIds.length === 0) continue;   // N2: drop, never relabel
    const { question, evidence: _e, requirement, ...rest } = q;
    out.push({ ...rest, type, text: question, likely: out.length < 4, evidenceBulletIds,
      sourceRequirementId: ids.requirements.get(requirement) ?? null });
  }
  return out;
}
```
- [ ] **Step 3: schema.** Failing tests in `tests/ai/schemas/interview-questions.test.ts` (rewritten):
  - a mix of 3/2/3/1/1/2 parses; one technical question short fails;
  - with `system_design: 0`, the JSON schema has no `system_design` property and `required` equals the remaining keys;
  - `"B99"` fails; `evidence: []` fails for technical and passes for gap;
  - a gap naming a non-absent ref fails; `"none"` passes for culture only;
  - `requirementRefs: []` still builds (every requirement can be filtered out by the protected-content scan);
  - the old length checks stay (three checkpoints, `redFlag` 10–200) and `followUps` is now exactly two.
```ts
const enumOf = (v: string[]) => z.enum((v.length ? v : ["none"]) as [string, ...string[]]);
// No .describe(): the shape repeats per family, so a description would be billed up to six times.
// The system prompt's Fields list is the one home for these (PR-1).
const item = (evidence: z.ZodType<string[]>, requirement: z.ZodType<string>) => z.object({
  requirement, evidence,                       // decide what it probes, then write it
  question: z.string().min(10).max(300),
  whyTheyAsk: z.string().min(10).max(240),
  frame: z.array(z.string().min(5).max(160)).length(3),
  checkpoints: z.array(z.string().min(5).max(140)).length(3),
  followUps: z.array(z.string().min(10).max(200)).length(2),
  redFlag: z.string().min(10).max(200),        // DB CHECK: 10–240
});
export function interviewQuestionsSchema({ mix, bulletRefs, requirementRefs, absentRefs }) {
  const bullets = z.array(enumOf(bulletRefs));
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const t of QUESTION_TYPES) {
    if (mix[t] === 0) continue;
    const req = t === "gap" ? absentRefs : t === "culture" ? [...requirementRefs, "none"] : requirementRefs;
    shape[t] = z.array(item(t === "gap" ? bullets : bullets.min(1), enumOf([...new Set(req)]))).length(mix[t]);
  }
  return z.object(shape) as unknown as z.ZodType<GeneratedQuestions>;
}
```
The keys, exactly: `technical`, `system_design`, `behavioral`, `situational`, `culture`, `gap`.
- [ ] **Step 4: soft correction in the runner.** Failing `tests/ai/run.test.ts`: mock `@/lib/db` (`aiRun.create` → `{ id: "run1" }`) and partially mock `ai` so `generateObject` is a stub. Use `retries: 1`.
  - `prefer` objects once → two calls; the second prompt contains the correction; the second value is returned.
  - `prefer` objects twice → two calls, `ok: true`, second value.
  - `prefer` objects, then the second call throws → `ok: true` with the **first** value and one `aiRun.create`.
  - `prefer` objects, then `verify` rejects the second → the first value.
  - `verify` failing twice still returns an error.

  Implement: `RunOptions.prefer?: (value: z.infer<S>) => string | null`, `AgentDef.prefer?: (value, input) => string | null`, passed through by `runAgent`. In `runStructured`, keep `let usable: z.infer<S> | null = null`. After `verify` passes: if `!opts.check && retryCount < opts.retries` and `prefer` returns text, set `usable`, `correction`, `lastFailure`, `retryCount++`, `continue`. Move the success ending into a local `finish(object)`. Call `finish(usable)` when `usable !== null` at the top of `catch` and after the loop. `prefer` is ignored on an agent with a checker, because a kept value would skip the check; say so in the doc comment.
- [ ] **Step 5: agent, prompt, service.**
  - `system-prompts/generate-questions.ts`: the design's text exactly, imports `LAW, STYLE` only. Expected sha256 `799fc2f5b6424d51b9d54b949c43fb55fe59104f5d065551715da6fb36570187` (4,063 characters). Version `interview-questions@8`.
  - `staticContext`: `Role: …`, `Seniority: ${i.seniority ?? "unstated"}`, then `<requirements>` with one line per requirement, all of them: `- R1 [required, mentioned 2×] text`, adding `, not evidenced` inside the brackets when absent. Remove `<not_evidenced>` and the two instruction lines after it. `dynamicContext`: `- B1 :: text`.
  - `questionWriter`: `schema: (i) => …`; `maxOutputTokens` stays 12,000. `verify` keeps only the candidate-claim check, over `Object.values(value).flat()`. `prefer`: when `voiceProblems` returns **three or more**, send a fixed sentence naming the reasons, never the text.
  - `generateQuestions(args)` takes `seniority` and `absentRequirementIds`, builds `mix`, and returns `assembleQuestions(value, { bullets: refMap("B", bullets), requirements: refMap("R", requirements) })`. Test with `runAgent` mocked: UUIDs come out and no ref leaks.
- [ ] **Step 6: pipeline and screen.**
  - `run-analysis.ts`: `MAX_QUESTION_BULLETS = 24`; add `seniority: string | null` to `jobMeta` in **both** branches (`analysis.seniority` on resume, `meta.seniority` on a fresh run); delete the `byText` map.
  - `QuestionView` gains `followUps: string[]` and `redFlag: string | null`; remove the duplicates from `PracticeQuestionView`; `prep/page.tsx` passes both.
  - `PushOn({ followUps, redFlag })` renders "They'll push on" and "What sinks it", each only when present, using the card's `.eyebrow` and `.answer-prose`. Place it after "Pull from", before `AnswerPanel`.
  - `tests/app/prep-push-on.test.tsx` (`renderToStaticMarkup`): both headings with data; empty string for `[]` and `null`.
- [ ] **Step 7: existing tests that change.**

| Test | Why |
|---|---|
| `tests/ai/system-prompts.test.ts` | New `generateQuestions` hash and version; "@7 asks for…" becomes "@8" with `"- checkpoints: three things"`, `"followUps:"`, `"redFlag:"`, `"claiming experience the profile does not show"`; `SYSTEM_2026_12` pin added |
| `tests/ai/prompts.fixtures.ts`, `prompts.test.ts` | `question_writer` gains `seniority: "senior"`, `mix`, `absentRequirementIds: ["r2"]`; only its pin moves |
| `tests/ai/agents.test.ts`, two QuestionWriter tests | Four-likely and invented-id cases cannot happen now; keep the ceiling and candidate-claim cases in the new shape; add: two flagged questions → `prefer` null, three → text |
| `tests/ai/schemas/interview-questions.test.ts`, `tests/domain/questions.test.ts` | Rewritten above |

- [ ] **Step 8: specs.md.** Line 42 (add follow-ups and red flag to the card); 862–868 (the mix table, server-set `likely`, the two new card lines); 2485–2488 (`interview-questions@8`, two follow-ups); 2588 (schema `interviewQuestionsSchema(mix, refs)`, @8); 2067–2073 (add `prefer`).
- [ ] **Step 9:** `pnpm vitest run tests/domain/question-mix.test.ts tests/domain/question-voice.test.ts tests/domain/questions.test.ts tests/ai tests/app/prep-push-on.test.tsx`, then `pnpm test` and `pnpm -s typecheck`.
- [ ] **Step 10:** jiraiya, `feat(prep): interviewer-voiced questions in a fixed round mix (interview-questions@8)`

---

### Task 2: Worked answers and grader (D2)

**Files**
- Modify: `lib/ai/schemas/question-answer.ts`, `lib/ai/agents/answer-writer.ts`, `lib/ai/prompts/{answer-writer,answer-grader}.ts`, `lib/ai/services/answer.ts`, `lib/ai/system-prompts/{answer-question,versions}.ts`, `app/actions/prep.ts`, `prep/{answer-panel,question-list}.tsx`
- Tests, new: `tests/ai/schemas/question-answer.test.ts`, `tests/ai/answer-service.test.ts`, `tests/app/prep-answer.test.ts`

**Interfaces**
```ts
export function generatedAnswerSchema(bulletRefs: string[]): z.ZodType<GeneratedAnswer>;
// GeneratedAnswer: headline, sections, resumeHooks: { bullet: string; useIt: string }[], keyConcepts
export type WorkedAnswer = Omit<GeneratedAnswer, "resumeHooks"> & { resumeHooks: ResumeHook[] };  // replaces QuestionAnswerOut
export function answerBullets(i: Pick<AnswerWriterInput, "evidenceBullets" | "otherBullets">): DomainBullet[]; // cited, then other
generateAnswer(...) → Result<{ answer: WorkedAnswer; aiRunId: string }>
```
`ResumeHookSchema` (`bulletId`, `useIt`), `StoredHooksSchema` and `StoredSectionsSchema` do not change.

- [ ] **Step 1: failing tests.**
  - Schema: no `followUps` key; every key required; `bullet: "B3"` fails with two refs; any string passes with `[]`.
  - Prompt: refs run on across both lists (`- B1 ::` cited, `- B2 ::` other) with no `id=`. Behavioral contains `Shape: the sections are the beats of a story`; `situational`, `system_design`, `technical` and `culture` each contain their own Shape line; a gap has no `Shape:`.
  - Grader prompt: contains the bullet text and matches no `/id=/`.
  - Service (`runAgent` mocked): hook `B2` → that bullet's UUID in `bulletId`; an unknown ref is dropped; no bullets → `[]`.
  - Action (mock style of `tests/app/practice-actions.test.ts`): the upsert's `create` **and** `update` carry `followUps` equal to the question's own two; a question with none stores `[]`.
- [ ] **Step 2: implement.**
  - The Shape lines are a `Record<string, string>` in `prompts/answer-writer.ts`, copied exactly from the design, placed after the frame note. Gap is absent from the record.
  - The last instruction line becomes "Every resumeHook must cite a ref from the two bullet lists above. Prefer <cited_bullets>."
  - Delete the agent's `verify`: the enum covers it. The checker mapping is unchanged.
  - System text, four edits to the current file: remove the `${HARD}` line; "cites one bullet id from the lists given" → "cites one bullet ref (B1, B2, …) from the lists given"; delete the whole `- followUps: three hard follow-ups…` line; delete "; each follow-up ≤ 20 words". Expected sha256 `081af7708ac991621743de0caaead17bec7d8937ea1b31fe77cc7a859e22bd64`. Version `question-answer@6`.
  - `answer-grade@1` text and version stay; only its bullet lines change, to `- ${b.text}`.
  - `AnswerPanel` gains `showFollowUps: boolean`, passed as `q.followUps.length === 0`. Render the block only when `showFollowUps && answer.followUps.length > 0`.
- [ ] **Step 3: existing tests that change.** The `answerQuestion` hash and version. Pins `answer_writer`, `answer_writer_gap`, `answer_grader`, `answer_grader_gap_frame`. The fixture's `"behavioural"` → `"behavioral"` (it is not an enum value, so no Shape line would match). Remove "AnswerWriter verify rejects a hook…", now covered by the schema and service tests.
- [ ] **Step 4: specs.md.** 880–883 (follow-ups come from the question; shape by type); 890 (enum of refs, dropped when unmapped); 292–294 (table comment: `follow_ups` copied from the question); 2590 (`generatedAnswerSchema(refs)`, @6).
- [ ] **Step 5:** `pnpm vitest run tests/ai tests/app/prep-answer.test.ts`, then full suite and typecheck.
- [ ] **Step 6:** jiraiya, `feat(prep): worked answers follow the question's shape; one follow-up set (question-answer@6)`

---

### Task 3: Tailoring, learning plan, smaller cuts (D3, D4, D5)

**Files**
- Modify: `lib/ai/schemas/{tailored-bullets,learning-plan,jd-analysis,drill}.ts`, `lib/ai/agents/{bullet-tailor,learning-planner,challenge-writer}.ts`, `lib/ai/prompts/{bullet-tailor,learning-planner,challenge-writer}.ts`, `lib/ai/services/{tailor,drill}.ts`, `lib/ai/system-prompts/{tailor-bullets,synthesise-plan,analyze-jd,coding-challenge,versions}.ts`, `lib/services/learning/build-plan.ts`, `lib/services/pipeline/{run-analysis,stages}.ts`, `lib/domain/{drill,selection,guardrails}.ts`, `lib/db/queries/drill.ts`, `app/actions/drill.ts`, `rapid/{revision-deck.tsx,types.ts}`
- Tests, new: `tests/ai/tailor-service.test.ts`, `tests/ai/learning-planner.test.ts`, `tests/ai/schemas/drill.test.ts`, `tests/domain/deck-slices.test.ts`, `tests/app/revision-deck-action.test.ts`

**3a. Tailoring (`tailor-bullets@6`)**
```ts
// schema, in this order: transform (enum unchanged), then rewrittenText: z.string().max(600)
// agents/bullet-tailor.ts — used by verify, the checker and the service
export function settleRewrite(out: TailoredBulletOut, source: string): { text: string; transform: Transform } {
  if (out.transform === "omit") return { text: source, transform: "omit" };
  const text = out.rewrittenText.trim();
  if (out.transform === "verbatim" || text === source.trim()) return { text: source, transform: "verbatim" };
  return { text, transform: out.transform };
}
```
- [ ] Failing tests:
  - `settleRewrite`: verbatim with stray text → the source; identical rephrase → verbatim; omit → source, transform `omit`.
  - `verify`: rephrase with `""` → a correction (under 10 characters); `verbatim` with `""` → null; PowerBI → a correction.
  - `checker.run` on verbatim, omit and identical text → `SKIPPED`, with `fetch` stubbed and never called.
  - Service (`runAgent` mocked): `sourceBulletId` is always the input bullet's id; failure still falls back to verbatim.
- [ ] Implement: `verify` settles first and returns null for verbatim or omit, then checks length, then `checkFabrication`. The checker returns `SKIPPED` (`typesafe/verdict`) when `settleRewrite(out, source).text === source`. The prompt tag becomes `<bullet>` with no id.
- [ ] System text edits: drop ` ${LAW}` from line 1 and its import; delete the `Forbidden:` line; replace the "Return it verbatim (transform "verbatim") only when… Unchanged beats embellished." line with `Decide transform first. "verbatim" only when the bullet already reads as a match or no honest rewrite brings it closer; unchanged beats embellished. For "verbatim" and "omit", rewrittenText is "".`; the self-check now opens `Self-check: no fact, number, tool, platform, seniority or scope outside the source bullet`, rest of the line unchanged. sha256 `c6e577de748b78242cc0a6ecdf758dee9801a55d718e90fe8bf93faff5b84f86`.

**3b. Learning plan (`learning-plan@5`)**
- [ ] `PlanGapSchema` = `skillName`, `whyItMatters`, `unlocksBulletDraft: z.string().max(320)` (no min), `materialNote: z.string().max(200)`. `SynthesisGap.resources` → `material: { title; author; entry; durationMin; summary } | null`, no id. Prompt lines: `material: title | author | …` and `material: none — return an empty materialNote`.
```ts
// lib/domain/selection.ts — S6 wrote its note about one course; a replacement must not inherit it.
export function stepNote(a: { courseId: string; notedCourseId: string | null; note: string | undefined }): string {
  return a.notedCourseId === a.courseId ? (a.note ?? "") : "";
}
```
- [ ] In `build-plan.ts`, record `notedCourseId = isScheduled(gap) ? gap.primary!.id : null` per gap when `synthesisGaps` is built, **before** `assertResourcesLive`. Write `note: isPrimary ? stepNote(…) : ""` and `jdQuote: gap.scored.requirement.evidenceQuote`.
- [ ] `verify`: delete the resource-id and jdQuote checks; `prose` reads `materialNote`. Delete `isGroundedQuote` from `guardrails.ts` (no other caller, no test).
- [ ] Failing tests: `stepNote` same id, different id, null; schema accepts `unlocksBulletDraft: ""` and has no `jdQuote` or `resources`; `verify` still rejects a stray skill, a missing gap, odds talk inside `materialNote`, and a URL in it.
- [ ] System text edits: delete the `- jdQuote:` line; "grounded in that quote." → "grounded in the posting line you were given. Never invent a requirement."; after "Reuse their vocabulary." add ` "" when no bullet is given.`; "- Each resource note: one sentence" → "- materialNote: one sentence"; after "Never describe content you were not given." add ` "" when no material is given.` sha256 `b7dfe31490b1db98d13a7c70b7245b629e3f064342909eaef76053060cc44fa5`.

**3c. Posting reader (`analyze-jd@5`)**
- [ ] Remove `usedRegions` from the schema, `run-analysis.ts`, `AnalysisStageState` and `readStageState`. Prompt: "…company blurb; list the headings you used in usedRegions." → "…company blurb." sha256 `bf579ee918fbff6f1e9b43e17fd56600c1bf8edd7c4ca3f2c1d3581738f3c8f6`. Test: the schema's keys are `meta` and `requirements`; `readStageState` on an old row carrying `usedRegions` still returns the other three fields.

**3d. Coding challenge (`coding-challenge@5`)**
```ts
export type GeneratedChallenge = Omit<StoredChallenge, "solution"> & { solution?: string };
export function generatedChallengeSchema(topics: Topics, language: CodeLanguage): z.ZodType<GeneratedChallenge> {
  const full = challengeShape(z.enum(topics));
  return language === "javascript" ? full.omit({ solution: true }) : full;
}
```
- [ ] `verifiedTests(value: GeneratedChallenge)`. The service stores `solution: value.solution ?? value.referenceJs`. `StoredChallengeSchema` is unchanged. The dynamic context prints "Language for \`solution\`: X." only for non-JavaScript.
- [ ] Prompt: "- solution uses the same…" → "- solution (Python, Java and C++ only) uses the same…". sha256 `e8480b43fb0f44d239fd371e5ec439c4c0367c2d6df232fdb4ac61d0bee3df39`.
- [ ] Tests: the JavaScript schema has no `solution`, Python requires it; `generateChallenge` for JavaScript (`runAgent` mocked) returns a value `StoredChallengeSchema` parses, with `solution === referenceJs`.

**3e. Shorter decks**
```ts
// lib/domain/drill.ts
export function sliceDeck<T extends { topic: string }>(cards: T[], count: number): T[] {
  const seen = new Map<string, number>();
  const depth = cards.map((c) => { const d = seen.get(c.topic) ?? 0; seen.set(c.topic, d + 1); return d; });
  return cards.map((_, i) => i).sort((a, b) => depth[a] - depth[b] || a - b)
    .slice(0, count).sort((a, b) => a - b).map((i) => cards[i]);
}
export function withDeckSlices<T extends { topic: string }>(
  built: { minutes: number; cards: T[] }[]): { minutes: number; cards: T[]; slicedFrom: number | null }[];
// one entry per REVISION_BUDGETS value: the built deck (slicedFrom null), else a slice of the NEAREST longer
// deck holding at least cardsForBudget(minutes) cards, else nothing
```
- [ ] Failing tests:
  - topics `A A A B B C D`, count 5 → indexes 0, 1, 3, 5, 6; count 2 → 0, 3;
  - only 45 built → 10, 20 and 30 have 5, 10 and 14 cards with `slicedFrom: 45`; 20 and 45 built → 10 comes from 20, 30 from 45; only 10 built → only 10; input not mutated;
  - action, with a stored 45-minute deck and a request for 20 → `ok`, 10 cards, and `checkPracticeAllowance`, `checkTokenAllowance`, `rateLimit`, `generateRevisionDeck` and `upsert` never called; the `findMany` where-clause carries `clerkUserId`.
- [ ] Implement: `DeckView.slicedFrom: number | null`; `getDecks` returns `withDeckSlices(parsed)`. In `buildRevisionDeck`, after the own-row check and before `readyAnalysis`, read `minutes: { gt: minutes }`, parse, slice, return; write no row. The client keeps built decks in state, derives with `withDeckSlices`, and starts on the first deck with `slicedFrom === null`, else 20.

**Existing tests that change.** Four hashes and versions in `system-prompts.test.ts`; pins `bullet_tailor`, `learning_planner`, `coding_challenge` (leave `learning_planner_nobudget`); the `learning_planner` fixture (`resources` → `material`); in `agents.test.ts`, remove "rejects an invented bullet id", drop `sourceBulletId` from the PowerBI case, and expect `<bullet>`.

**Docs.** specs.md 835 (the server sets the FK, no id leaves the model); 1014 (OUT-4: the server stores the requirement's own quote); 943 and 952–956 (`materialNote`, no ids); 1964–1967 (shorter decks are slices, free); 1981–1984 (JavaScript's solution is `referenceJs`); 2585, 2586, 2591, 2594 (versions and schemas). Also `docs/learning-engine/guardrails.md` 93–95 and `prompts.md` 201 and 239.

- [ ] `pnpm vitest run tests/ai tests/domain/deck-slices.test.ts tests/app/revision-deck-action.test.ts`, then full suite and typecheck.
- [ ] jiraiya, one commit per sub-part so each can be reverted: `refactor(ai): tailor-bullets@6 …`, `refactor(learning): learning-plan@5 …`, `refactor(ai): analyze-jd@5 and coding-challenge@5 …`, `feat(rapid): shorter decks come from longer ones`

---

### Task 4: The control form (D6)

**Files**
- Create: `scripts/ops/ai-audit-rows.ts` (no side effects), `scripts/ops/ai-audit.ts`, `tests/structure/ai-audit.test.ts`
- Modify: `package.json` (`"audit:ai": "pnpm script scripts/ops/ai-audit.ts"`), specs.md 2611 (name the command beside Evals)
- **You write `docs/product/ai-audit.md` before this task's commit; the test is red without it.**

```ts
export interface AuditRow { agent: string; promptVersion: string; system: string; schemaChars: number; fields: string[] }
export async function auditRows(): Promise<AuditRow[]>;          // one per AGENTS entry
export const estimate = (chars: number) => Math.ceil(chars / 4);
```
`auditRows` reads `AGENTS`, calls schema factories with a `SAMPLES` record, and measures `JSON.stringify(await asSchema(schema).jsonSchema)` (`asSchema` from `ai`, the same conversion a real call uses). `fields` is `Object.keys(jsonSchema.properties)`. Samples are needed for `interview_questions` (all six families, 24 bullets, 25 requirements), `question_answer` (16 bullets), `revision_cards`, `quiz_round`, and `coding_challenge` with `language: "python"`, so `solution` appears.

**Row format the test parses.** One Markdown table row per agent. The first cell is the agent name in backticks and nothing else. Every top-level output field appears in backticks somewhere in the same line.
```
| `tailor_bullet` | `tailor-bullets@6` | once per bullet | 2,041 → 1,919 | `transform` → diff label; `rewrittenText` → résumé | … | keep |
```
- Match: `` /^\|\s*`([a-z_]+)`\s*\|.*$/gm ``. The test ignores cell order after the first cell and any extra columns.
- Do not start a row of another table with a backticked agent name; the test requires exactly one row per agent.
- Avoid `|` inside cells.
- Fields to name for `interview_questions` are the six family keys; for `revision_cards`, `cards`; for `quiz_round`, `questions`.

- [ ] **Step 1: failing test**
```ts
it.each(Object.keys(AGENTS))("%s has exactly one register row", …)
it("every top-level output field is named in its agent's row", …)   // failure lists "agent.field"
it("no system prompt exceeds its budget", …)                        // failure lists agent, length, budget
it("every agent has a budget", …)
const BUDGET = { extract_profile: 1400, transcribe_document: 550, analyze_jd: 950, tailor_bullet: 2100, tailor_summary: 1700,
  interview_questions: 4300, question_answer: 1900, answer_grade: 2500, synthesise_learning_plan: 2100, revision_cards: 2250,
  quiz_round: 2100, coding_challenge: 1550, code_review: 1350 };    // characters; today's lengths plus roughly 5–12%
```
- [ ] **Step 2: implement.** The script prints a table: agent, version, system, schema, total, then "Estimate: characters ÷ 4. Excludes the run's own data and reasoning tokens." No `../env` import. Verify with `env -u DATABASE_URL -u OPENAI_API_KEY pnpm audit:ai`: 13 rows, exit 0.
- [ ] **Step 3:** `pnpm vitest run tests/structure`, then full suite and typecheck.
- [ ] **Step 4:** jiraiya, `feat(ops): AI audit register, pnpm audit:ai and its drift test`

For your "tokens before" column, system / schema characters measured on today's code:

| Agent | System | Schema |
|---|---|---|
| `extract_profile` | 1,249 | 6,722 |
| `transcribe_document` | 489 | 271 |
| `analyze_jd` | 862 | 2,223 |
| `tailor_bullet` | 2,041 | 797 |
| `tailor_summary` | 1,513 | 507 |
| `interview_questions` | 3,476 | 2,085 |
| `question_answer` | 2,332 | 2,078 |
| `answer_grade` | 2,257 | 1,984 |
| `synthesise_learning_plan` | 1,913 | 2,080 |
| `revision_cards` | 2,028 | 1,307 |
| `quiz_round` | 1,885 | 1,049 |
| `coding_challenge` | 1,378 | 2,767 |
| `code_review` | 1,211 | 1,278 |

---

## Rules for the coder
- When a **system prompt** hash fails, the text is wrong: fix the text, not the hash. All six hashes above were computed from these exact edits.
- When an **assembled prompt** pin fails (`prompts.test.ts`), re-pin only the keys the task names. Any other key moving is a bug.

## Review focus for neji
- **Resumed runs:** a run that skips stage ① must pass `analysis.seniority`, not null, or every resumed senior role gets mid-level questions.
- **Kept result:** `prefer` returning the first value must write one `ai_runs` row with the tokens of **both** attempts summed.
- **Behavioural answers:** the system text says sections say nothing about the candidate, while the Shape line describes the candidate's story. Check that no path puts a first-person claim in `sections`; the Jev checker is the only lock there.
- **Learning note:** when the scheduled primary is dead, the replacement's note must be `""`.
- **Not proven without a key:** that the provider accepts the per-family schema, and that the questions read well live. Both are PENDING gates, so do not report them as verified.
