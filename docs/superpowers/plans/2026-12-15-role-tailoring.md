# Role tailoring — one call per role (2026-12-15)

**Goal.** Replace `bulletTailor` (one model call per bullet) with `roleTailor`: one call per role (`scopeRef`), with at most 8 bullets per call. Each bullet is still rewritten against its own single best requirement and checked against its own source.

**Architecture.**
- A pure helper, `lib/domain/tailor-batches.ts`, groups the ranked bullets by role and chunks them.
- The `tailor_role` agent returns one row per input id. Its schema is built from the input, so a foreign id or a wrong count cannot parse.
- `tailorRole()` in `lib/ai/services/tailor.ts` runs the deterministic guard and the Jev checker on each bullet against that bullet's own text and requirement. It sends only the flagged bullets into one repair call. Anything still flagged after that goes out verbatim.
- Stage ③ runs these chunks through the existing worker pool, checks the token ceiling before each chunk, and writes results back into their ranked slots.

**Decision.** hokage, 2026-12-15:
- The FK from tailored bullets to their source (N1) is unchanged.
- `tailored_bullets.ai_run_id` has no unique constraint, so many rows can share one run id.
- N6 holds through a narrower, input-derived schema.
- There is no agent-level `checker`, because `runStructured`'s checker judges the whole output and would send the whole role verbatim over one flagged bullet.

**Global constraints.**
- §11 test-first: every step starts with a failing Vitest test, and `pnpm test` plus `pnpm -s typecheck` are green after every task.
- §3 / N1: a call carries one role's bullets, each with its own `<requirement>`. Never the JD, never another role. Bullets with no requirement never enter a call.
- N6: output only through `runAgent` → `generateObject` → `roleTailorSchema(ids)`.
- N7: no bullet text in logs or `AppError`. `blockedBy` carries only `kind:token`, `checker`, error codes or `token_ceiling`, as today.
- §10: domain stays pure (`lib/domain/tailor-batches.ts` imports only `./types`). Agents hold no prompt text; the builders live in `lib/ai/prompts/`.
- §13 vocabulary: `TailoredBullet`, `ExperienceBullet`. A "role" here is a `scopeRef` group; it is not a new noun in code.
- Parallel plans: do not touch stages ①, ④ or ⑤ of `run-analysis.ts`, `lib/ai/services/analyze-jd.ts`, `lib/domain/tokens.ts`, `app/(app)/analysis/[id]/preview/*` or `results-header.tsx`.
- Baseline: 65 files, 704 tests, typecheck green. Record the counts at the start of each task.

## PENDING.md lines to add
(see the task list in PENDING.md, section "Role tailoring")

---

### Task 1: Pure batching

**Files.** Create `lib/domain/tailor-batches.ts`. Test `tests/domain/tailor-batches.test.ts`.

**Interfaces.** Produces:
```ts
import type { DomainBullet, DomainRequirement } from "./types";
export const ROLE_BATCH_MAX = 8;
export interface TailorTarget { bullet: DomainBullet; requirement: DomainRequirement | null }
export interface TailorBatch { scopeRef: string; items: Array<{ index: number; bullet: DomainBullet; requirement: DomainRequirement }> }
export function planTailorBatches(targets: TailorTarget[], max: number = ROLE_BATCH_MAX): { batches: TailorBatch[]; untargeted: number[] };
```
`index` is the position in `targets`, which is the ranked order.

- [ ] **Step 1: failing tests.**
```ts
import { describe, expect, it } from "vitest";
import { planTailorBatches, ROLE_BATCH_MAX } from "@/lib/domain/tailor-batches";
const R = { id: "r1", kind: "hard_skill" as const, text: "SQL", necessity: "required" as const, mentionCount: 1, skillName: null, evidenceQuote: "SQL" };
const t = (id: string, scopeRef: string, withReq = true) => ({ bullet: { id, text: `Bullet ${id} text`, scope: "work" as const, scopeRef, skillNames: [], recencyMonths: 1 }, requirement: withReq ? R : null });
const shape = (bs: ReturnType<typeof planTailorBatches>["batches"]) => bs.map((b) => [b.scopeRef, b.items.map((i) => [i.index, i.bullet.id])]);

describe("planTailorBatches", () => {
  it("a role call holds at most eight bullets", () => expect(ROLE_BATCH_MAX).toBe(8));
  it("groups by role in ranked order and never mixes roles", () => {
    const { batches, untargeted } = planTailorBatches([t("a1","work.0"), t("b1","work.1"), t("a2","work.0"), t("c1","projects.0"), t("b2","work.1")]);
    expect(shape(batches)).toEqual([["work.0", [[0,"a1"],[2,"a2"]]], ["work.1", [[1,"b1"],[4,"b2"]]], ["projects.0", [[3,"c1"]]]]);
    expect(untargeted).toEqual([]);
  });
  it("a bullet with no requirement never enters a batch", () => {
    const { batches, untargeted } = planTailorBatches([t("a1","work.0"), t("a2","work.0",false), t("b1","work.1",false)]);
    expect(shape(batches)).toEqual([["work.0", [[0,"a1"]]]]);
    expect(untargeted).toEqual([1, 2]);
  });
  it("chunks a role at the limit; chunks run in order of their first ranked bullet", () => {
    const targets = [...Array.from({ length: 9 }, (_, i) => t(`a${i}`, "work.0")), t("b0","work.1"), t("a9","work.0")];
    const { batches } = planTailorBatches(targets);
    expect(batches.map((b) => b.items.map((i) => i.index))).toEqual([[0,1,2,3,4,5,6,7],[8,10],[9]]);
    expect(batches.map((b) => b.scopeRef)).toEqual(["work.0","work.0","work.1"]);
  });
  it("honours a smaller max", () =>
    expect(planTailorBatches([t("a0","work.0"), t("a1","work.0"), t("a2","work.0")], 2).batches.map((b) => b.items.map((i) => i.index))).toEqual([[0,1],[2]]));
  it("each item carries its own requirement", () => expect(planTailorBatches([t("a0","work.0")]).batches[0].items[0].requirement).toBe(R));
  it("nothing in, nothing out", () => expect(planTailorBatches([])).toEqual({ batches: [], untargeted: [] }));
});
```
- [ ] **Step 2: run `pnpm vitest run tests/domain/tailor-batches.test.ts`.** Expected FAIL: `Failed to resolve import "@/lib/domain/tailor-batches"`.
- [ ] **Step 3: implement `planTailorBatches` in `lib/domain/tailor-batches.ts`.**
  - Walk `targets` once. A null requirement goes to `untargeted`; otherwise append `{index, bullet, requirement}` to a `Map<scopeRef, items[]>`, which keeps insertion order.
  - Slice each group into chunks of `max`.
  - Sort all chunks by `items[0].index`, ascending.
  - Doc comment: why roles never mix (§3, "never mixes roles"), and why high-relevance chunks come first (the token ceiling cuts the least relevant).
- [ ] **Step 4:** run it, expect PASS. Then `pnpm test` and `pnpm -s typecheck` are green.
- [ ] **Step 5:** jiraiya, `feat(domain): group ranked bullets into per-role tailoring batches`.

---

### Task 2: The `tailor_role` agent (additive; `bulletTailor` stays live until Task 4)

**Files.**
- Create `lib/ai/system-prompts/tailor-role.ts`, `lib/ai/prompts/role-tailor.ts` and `lib/ai/agents/role-tailor.ts`.
- Modify `lib/ai/schemas/tailored-bullets.ts`, `lib/ai/system-prompts/index.ts` (add `tailorRole` to `SYSTEM`, keep `tailorBullets`) and `lib/ai/system-prompts/versions.ts` (add `tailorRole: "tailor-role@1"` after `tailorBullets`).
- Tests: `tests/ai/agents.test.ts`, `tests/ai/prompts.test.ts`, `tests/ai/prompts.fixtures.ts` and `tests/ai/system-prompts.test.ts`.

**Interfaces.**

In `lib/ai/schemas/tailored-bullets.ts`:
- Lift the existing `rewrittenText` and `transform` field definitions into module consts `RewrittenText` and `TransformField`, with identical `.min/.max/.describe`.
- `TailoredBulletSchema` reuses them and its JSON schema is unchanged (the `bullet_tailor` prompt pin must stay green).
- Add:
```ts
export function roleTailorSchema(ids: readonly [string, ...string[]]) {
  return z.object({
    bullets: z.array(z.object({
      sourceBulletId: z.enum(ids).describe("One of the item ids you were given, exactly. Each id once."),
      rewrittenText: RewrittenText,
      transform: TransformField,
    })).length(ids.length),
  });
}
export type RoleTailorOut = z.infer<ReturnType<typeof roleTailorSchema>>;
```

In `lib/ai/agents/role-tailor.ts` (`import "server-only"`):
```ts
export interface RoleTailorItem {
  bullet: DomainBullet;
  requirement: DomainRequirement;
  /** Repair call only: why this bullet's previous rewrite was rejected. A fixed sentence or guard finding, never checker prose. */
  correction?: string;
}
export interface RoleTailorInput { jobTitle: string; items: RoleTailorItem[] }
export const roleTailor = defineAgent({
  name: "tailor_role", promptVersion: PROMPT_VERSIONS.tailorRole, model: "writer",
  schema: (i: RoleTailorInput) => roleTailorSchema(i.items.map((x) => x.bullet.id) as [string, ...string[]]),
  system: SYSTEM.tailorRole, staticContext: prompt.staticContext, dynamicContext: prompt.dynamicContext,
  reasoningEffort: "low", maxOutputTokens: (i) => 1_000 + 400 * i.items.length, timeoutMs: 60_000, retries: 1,
  inputGuards: ["pii"], outputGuards: ["no_urls", "tone"],
  verify: (value, i) => /* structural only, see below */,
  // NO checker — per-bullet checks live in tailorRole (lib/ai/services/tailor.ts).
});
```
`verify`:
- Compute `missing` (input ids absent from the output) and `repeated` (ids returned more than once).
- If both are empty, return `null`.
- Otherwise return exactly `` `Return every item id exactly once. Missing: ${missing.join(", ") || "none"}. Repeated: ${repeated.join(", ") || "none"}.` ``.

The doc comment says:
- one role, each bullet against its own requirement;
- why there is no agent-level checker;
- that `define.ts` already accepts a function for `schema` and `maxOutputTokens`, so no change is needed there.

In `lib/ai/prompts/role-tailor.ts`:
```ts
export function staticContext(i: RoleTailorInput): string; // `Role being applied for: ${i.jobTitle}`
export function dynamicContext(i: RoleTailorInput): string;
```
For each item, join these lines with `"\n"`:
- `<item id="${id}" necessity="${necessity}">`
- `<requirement>${text}</requirement>`
- `<bullet>${text}</bullet>`
- `<correction>${correction}</correction>` (only when `correction` is set)
- `</item>`

Join the items with `"\n\n"`.

`lib/ai/system-prompts/tailor-role.ts`, exact text:
```ts
import { FACTS, LAW } from "./shared";

export const tailorRole = `Rewrite the résumé bullets of ONE role so a recruiter screening for this posting sees each bullet's match in its first five words. Each <item> holds one bullet and the ONE posting requirement that bullet is rewritten toward. ${LAW}
${FACTS}
Each bullet is its own job:
- rewrite it ONLY against its own <requirement>; the other items are not context for it;
- never move a number, tool, platform, scope or claim from one bullet to another, even within this role;
- return every item id exactly once as sourceBulletId; never an id you were not given;
- where an item has a <correction>, its previous rewrite was rejected for that reason: fix exactly that.
Do real work. A useful rewrite:
- leads with the part of the bullet that answers its requirement, then the result;
- swaps the candidate's generic words for the posting's exact term wherever the bullet's own claim supports it ("reports" → "dashboards" only if they were dashboards);
- opens with a strong, specific past-tense verb; cuts filler ("responsible for", "worked on", "helped with", "various");
- keeps every number, and moves a result to the end where it lands hardest.
Allowed: rephrase in the posting's vocabulary; reorder clauses; requantify using a number already on that bullet; omit if it has nothing to do with its requirement.
Forbidden: any number, tool, platform, seniority, scope or team size not on that bullet; anything from another bullet or role.
Length: each rewrite at most its source length plus 10 words.
Return a bullet verbatim (transform "verbatim") only when it already reads as a match or no honest rewrite brings it closer. Unchanged beats embellished.
Example — source "Responsible for building Python ETL jobs; report time went down 40%", requirement "data pipelines":
good "Built Python data pipelines that cut report time 40%" · bad "Architected scalable Airflow pipelines for 10M rows" (new tool, new number, new seniority) · weak "Responsible for Python ETL data pipelines; report time down 40%" (filler kept, match buried).
Example — two items in one role, "Cut deploy time 30% with GitHub Actions" and "Wrote the on-call runbook", the second targeting "incident response":
bad "Wrote the on-call runbook, cutting incident time 30%" (the 30% belongs to the other bullet).
Self-check: for every item, no fact, tool or skill outside that item's own bullet — a posting term is used only where the bullet already states that thing.`;
```

- [ ] **Step 1: failing tests.**

In `tests/ai/agents.test.ts` (add the imports `roleTailor` and `roleTailorSchema`):
```ts
{
  const b = (id: string, text: string) => ({ id, text, scope: "work" as const, scopeRef: "work.0", skillNames: [], recencyMonths: 3 });
  const r = (id: string, text: string) => ({ id, kind: "hard_skill" as const, text, necessity: "required" as const, mentionCount: 1, skillName: null, evidenceQuote: text });
  const input = { jobTitle: "Data Analyst", items: [
    { bullet: b("b1", "Built weekly sales reports in Excel for the regional team."), requirement: r("r1", "Reporting in Excel") },
    { bullet: b("b2", "Cut month-end close from 5 days to 3 with SQL checks."), requirement: r("r2", "SQL") },
  ] };
  const row = (id: string) => ({ sourceBulletId: id, rewrittenText: "Built weekly Excel sales reports for the region.", transform: "rephrase" });
  it("RoleTailor schema takes each of the role's ids once", () =>
    assert.equal(roleTailorSchema(["b1","b2"]).safeParse({ bullets: [row("b2"), row("b1")] }).success, true));
  it("RoleTailor schema rejects an id from outside the role", () =>
    assert.equal(roleTailorSchema(["b1","b2"]).safeParse({ bullets: [row("b1"), row("b9")] }).success, false));
  it("RoleTailor schema rejects too few or too many rows", () => {
    assert.equal(roleTailorSchema(["b1","b2"]).safeParse({ bullets: [row("b1")] }).success, false);
    assert.equal(roleTailorSchema(["b1","b2"]).safeParse({ bullets: [row("b1"), row("b2"), row("b1")] }).success, false);
  });
  it("RoleTailor builds its schema from its own input", () => {
    const s = (roleTailor.schema as (i: typeof input) => ReturnType<typeof roleTailorSchema>)(input);
    assert.equal(s.safeParse({ bullets: [row("b1"), row("b3")] }).success, false);
  });
  it("RoleTailor verify flags a missing and a repeated id, passes each once", async () => {
    assert.equal(await roleTailor.verify!({ bullets: [row("b1"), row("b1")] } as never, input as never), "Return every item id exactly once. Missing: b2. Repeated: b1.");
    assert.equal(await roleTailor.verify!({ bullets: [row("b2"), row("b1")] } as never, input as never), null);
  });
  it("RoleTailor: writer, low effort, one retry, 60s, ceiling grows per bullet, no agent-level checker", () => {
    expect(roleTailor).toMatchObject({ name: "tailor_role", promptVersion: "tailor-role@1", model: "writer", reasoningEffort: "low", retries: 1, timeoutMs: 60_000 });
    assert.equal((roleTailor.maxOutputTokens as (i: typeof input) => number)(input), 1_800);
    assert.deepEqual(roleTailor.inputGuards, ["pii"]);
    assert.deepEqual(roleTailor.outputGuards, ["no_urls", "tone"]);
    assert.equal(roleTailor.checker, undefined);
  });
  it("RoleTailor sends one role's items, each with its own requirement, never the posting", () => {
    assert.equal(assemblePrompt(roleTailor, input as never),
      `Role being applied for: Data Analyst${PROMPT_SEPARATOR}<item id="b1" necessity="required">\n<requirement>Reporting in Excel</requirement>\n<bullet>Built weekly sales reports in Excel for the regional team.</bullet>\n</item>\n\n<item id="b2" necessity="required">\n<requirement>SQL</requirement>\n<bullet>Cut month-end close from 5 days to 3 with SQL checks.</bullet>\n</item>`);
  });
  it("RoleTailor puts a repair correction inside its own item only", () => {
    const p = assemblePrompt(roleTailor, { ...input, items: [input.items[0], { ...input.items[1], correction: "Fix it." }] } as never);
    assert.ok(p.endsWith("<bullet>Cut month-end close from 5 days to 3 with SQL checks.</bullet>\n<correction>Fix it.</correction>\n</item>"));
    assert.equal(p.split("<correction>").length - 1, 1);
  });
}
```

In `tests/ai/prompts.fixtures.ts`, add the type keys `role_tailor: RoleTailorInput; role_tailor_repair: RoleTailorInput;` and the values:
```ts
role_tailor: { jobTitle: "Frontend Engineer", items: [{ bullet: b1, requirement: requirement("r1", "React at scale") }, { bullet: b2, requirement: requirement("r2", "Mentoring", "preferred") }] },
role_tailor_repair: { jobTitle: "Frontend Engineer", items: [{ bullet: b1, requirement: requirement("r1", "React at scale"), correction: "The rewrite states a number the source does not. Use only numbers the source bullet states." }] },
```
In `tests/ai/prompts.test.ts`, add `role_tailor` and `role_tailor_repair` to `assembled` and to `PINNED`. Use `"0"` as a placeholder hash, then paste the received hashes from the failing diff in Step 4.

In `tests/ai/system-prompts.test.ts`:
- Add `tailorRole: "0"` to the SYSTEM hash map (placeholder, replaced in Step 4).
- Add `tailorRole: "tailor-role@1"` to the versions map.
- Add:
```ts
it("tailor-role@1 scopes each bullet to its own requirement and keeps every tailor-bullets rule", () => {
  for (const s of ["ONLY against its own <requirement>", "never move a number, tool, platform, scope or claim from one bullet to another",
    "return every item id exactly once", "Unchanged beats embellished", "at most its source length plus 10 words", "Frozen facts",
    "Nothing is invented", 'good "Built Python data pipelines that cut report time 40%"', "the 30% belongs to the other bullet"]) expect(SYSTEM.tailorRole).toContain(s);
});
```
- [ ] **Step 2: run `pnpm vitest run tests/ai`.** Expected FAIL: `Failed to resolve import "@/lib/ai/agents/role-tailor"`.
- [ ] **Step 3: implement the files** listed under Interfaces.
- [ ] **Step 4: run again.** Only the placeholder hash assertions should fail. Copy the received sha256 values for `role_tailor`, `role_tailor_repair` and `tailorRole` into the pins, then re-run: PASS. `bullet_tailor` and `tailorBullets` must still match their old hashes. Then `pnpm test` and `pnpm -s typecheck` green.
- [ ] **Step 5:** jiraiya, `feat(ai): tailor_role agent — one call per role, schema built from the role's own ids`.

---

### Task 3: `tailorRole` service and pipeline stage ③

**Files.**
- Modify `lib/ai/services/tailor.ts`.
- Modify `lib/services/pipeline/run-analysis.ts`, touching only:
  - line 4: the import;
  - one new import line after `import { orderSkills, rankBullets } …`;
  - the `TAILOR_CONCURRENCY` comment;
  - the stage ③ comment at ~484;
  - the body of `if (!done.rewriting) { try { … } }` from `const ranked` through `for (const slot of slots) …`.
- Modify `scripts/evals/live.ts` (the `bullet-tailor` and `summary-tailor` cases).
- Test: create `tests/ai/services/tailor.test.ts`.

**Interfaces.** Produces, in `lib/ai/services/tailor.ts`:
```ts
export interface TailoredResult { sourceBulletId; originalText; rewrittenText; transform: Transform; targetsRequirementId: string | null; aiRunId: string | null; blockedBy: string[] } // tokensUsed REMOVED
export function verbatimResult(bullet: DomainBullet, targetsRequirementId: string | null, aiRunId: string | null, blockedBy: string[]): TailoredResult;
export async function tailorRole(args: {
  clerkUserId: string; analysisId: string; jobTitle: string;
  items: Array<{ bullet: DomainBullet; requirement: DomainRequirement }>;
  /** The role's scoped allowlist: global skills + this scopeRef's skills (run-analysis `scopedTerms`). */
  profileTerms: string[];
}): Promise<{ results: TailoredResult[]; tokensUsed: number }>;
```
`tailorBullet` is deleted. `tailorSummary` is unchanged.

Consumes:
- `runAgent` and `roleTailor`;
- `checkFabrication` from `@/lib/domain/fabrication` (the guard);
- `checkFabrication as checkWithJev` from `../typesafe/fabrication`;
- `correctionFor` from `../typesafe/verdict`;
- `ROLE_BATCH_MAX` from `@/lib/domain/tailor-batches`.

**Algorithm for `tailorRole`.** This is the part the signature does not settle:
1. If `items` is empty, return `{ results: [], tokensUsed: 0 }` with no call.
2. Throw `new Error("tailorRole: items must come from one role")` if the items span more than one `bullet.scopeRef`. Throw `new Error("tailorRole: at most 8 bullets per call")` if `items.length > ROLE_BATCH_MAX`. These are programmer errors; `planTailorBatches` makes them unreachable.
3. Make the first call: `runAgent(roleTailor, { jobTitle, items: items.map(({ bullet, requirement }) => ({ bullet, requirement })) }, ctx)`.
   - If it fails, return every item as `verbatimResult(bullet, requirement.id, null, [error.code])` with `tokensUsed: 0`.
   - If it succeeds, add `inputTokens + outputTokens` to the token count.
4. `judge(item, row)` returns `{ ok: true } | { ok: false; blockedBy: string[]; correction: string }`:
   - If `row.rewrittenText.trim() === bullet.text.trim()`, it is ok, with no checks.
   - Otherwise run the guard with exactly the old call shape, `checkFabrication({ source: bullet.text, rewritten: row.rewrittenText, profileTerms })`. On findings, return `blockedBy = findings.map(f => \`${f.kind}:${f.token}\`)` and `correction = findings.map(f => \`Remove "${f.token}" — ${f.reason}. Only what the source bullet states.\`).join(" ")`.
   - Otherwise call `checkWithJev({ source: bullet.text, profileTerms, postingTerms: [requirement.text] }, { text: row.rewrittenText }, ctx)`. If `verdict.flagged && !verdict.skipped`, return `{ blockedBy: ["checker"], correction: correctionFor(verdict) }`.
   - Judge all items in parallel with `Promise.all`, matching each output row to its item by `sourceBulletId`.
5. If any items fail, make one repair call: `runAgent(roleTailor, { jobTitle, items: failing.map(f => ({ bullet, requirement, correction: f.correction })) }, ctx)`.
   - If it fails, each failing item becomes `verbatimResult(…, firstRunId, first-round blockedBy)`.
   - If it succeeds, add its tokens and re-judge the failing items. A clean item gets the repaired row with the repair run's id; a still-failing item becomes `verbatimResult(…, repairRunId, second-round blockedBy)`.
6. Clean rows become `{ sourceBulletId, originalText: bullet.text, rewrittenText, transform, targetsRequirementId: requirement.id, aiRunId: <run that produced it>, blockedBy: [] }`.
7. Return `results` in the input order of `items`.

Rewrite the file header comment, briefly: scoping is now one role per call with each bullet against its own requirement, never the JD and never another role. The cost decision is unchanged (each bullet is tailored once and shared by all drafts). The layers are now: the schema built from ids → structural verify → per-bullet guard + Jev → one repair → verbatim → the FK.

- [ ] **Step 1: failing tests** in `tests/ai/services/tailor.test.ts`:
```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/ai/agents/define", async (orig) => ({ ...(await orig<typeof import("@/lib/ai/agents/define")>()), runAgent: vi.fn() }));
vi.mock("@/lib/ai/typesafe/fabrication", () => ({ checkFabrication: vi.fn() }));
import * as define from "@/lib/ai/agents/define";
import * as jev from "@/lib/ai/typesafe/fabrication";
import { roleTailor } from "@/lib/ai/agents/role-tailor";
import { correctionFor } from "@/lib/ai/typesafe/verdict";
import { tailorRole, verbatimResult } from "@/lib/ai/services/tailor";

const runAgent = define.runAgent as unknown as ReturnType<typeof vi.fn>;
const checkWithJev = jev.checkFabrication as unknown as ReturnType<typeof vi.fn>;
const CLEAN = { flagged: false, p: 0.1, kind: "none", skipped: false };
const FLAG_TOOL = { flagged: true, p: 0.9, kind: "tool", skipped: false };
const bullet = (id: string, text: string, scopeRef = "work.0") => ({ id, text, scope: "work" as const, scopeRef, skillNames: [], recencyMonths: 6 });
const req = (id: string, text: string) => ({ id, kind: "hard_skill" as const, text, necessity: "required" as const, mentionCount: 1, skillName: null, evidenceQuote: text });
const B1 = bullet("b1", "Built weekly sales reports in Excel for the regional team.");
const B2 = bullet("b2", "Cut month-end close from 5 days to 3 with SQL checks.");
const B3 = bullet("b3", "Trained two new analysts on the reporting process.");
const items = [{ bullet: B1, requirement: req("r1", "Reporting in Excel") }, { bullet: B2, requirement: req("r2", "SQL") }, { bullet: B3, requirement: req("r3", "Mentoring") }];
const args = { clerkUserId: "u", analysisId: "a1", jobTitle: "Data Analyst", items, profileTerms: ["Excel", "SQL"] };
const RW = { b1: "Built weekly Excel sales reports for the regional team.", b2: "Cut month-end close from 5 days to 3 with SQL checks on the ledger.", b3: "Trained two new analysts on the reporting process and its checks." };
const BAD_B2 = "Cut month-end close from 5 days to 3 with SQL checks, saving 40 hours.";
const row = (id: keyof typeof RW, text = RW[id]) => ({ sourceBulletId: id, rewrittenText: text, transform: "rephrase" });
const ok = (bullets: object[], aiRunId: string, inputTokens = 300, outputTokens = 200) =>
  ({ ok: true, value: { value: { bullets }, aiRunId, retryCount: 0, inputTokens, outputTokens, cachedInputTokens: 0 } });
const pick = (r: { results: { sourceBulletId: string }[] }, id: string) => r.results.find((x) => x.sourceBulletId === id)!;

beforeEach(() => { vi.clearAllMocks(); checkWithJev.mockResolvedValue(CLEAN); });

describe("tailorRole", () => {
  it("all clean: one call, input order kept, each bullet attributed to the call, tokens counted once", async () => {
    runAgent.mockResolvedValueOnce(ok([row("b3"), row("b1"), row("b2")], "run1"));
    const r = await tailorRole(args);
    expect(runAgent).toHaveBeenCalledTimes(1);
    expect(runAgent.mock.calls[0][0]).toBe(roleTailor);
    expect(runAgent.mock.calls[0][1]).toEqual({ jobTitle: "Data Analyst", items });
    expect(r.tokensUsed).toBe(500);
    expect(r.results.map((x) => [x.sourceBulletId, x.rewrittenText, x.targetsRequirementId, x.aiRunId, x.blockedBy])).toEqual([
      ["b1", RW.b1, "r1", "run1", []], ["b2", RW.b2, "r2", "run1", []], ["b3", RW.b3, "r3", "run1", []]]);
    const forB2 = checkWithJev.mock.calls.find((c) => c[0].source === B2.text)!;
    expect(forB2[0]).toEqual({ source: B2.text, profileTerms: ["Excel", "SQL"], postingTerms: ["SQL"] });
    expect(forB2[1]).toEqual({ text: RW.b2 });
  });
  it("an unchanged bullet is not sent to Jev", async () => {
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2"), { sourceBulletId: "b3", rewrittenText: B3.text, transform: "verbatim" }], "run1"));
    const r = await tailorRole(args);
    expect(checkWithJev).toHaveBeenCalledTimes(2);
    expect(pick(r, "b3")).toMatchObject({ transform: "verbatim", aiRunId: "run1", blockedBy: [] });
  });
  it("a guard failure sends only that bullet, with its own correction, into one repair call", async () => {
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2", BAD_B2), row("b3")], "run1"))
            .mockResolvedValueOnce(ok([row("b2")], "run2", 100, 50));
    const r = await tailorRole(args);
    expect(runAgent).toHaveBeenCalledTimes(2);
    expect(runAgent.mock.calls[1][1]).toEqual({ jobTitle: "Data Analyst", items: [{ ...items[1], correction: 'Remove "40" — number not present on the source bullet. Only what the source bullet states.' }] });
    expect(pick(r, "b2")).toMatchObject({ rewrittenText: RW.b2, aiRunId: "run2", blockedBy: [] });
    expect(pick(r, "b1").aiRunId).toBe("run1");
    expect(r.tokensUsed).toBe(650);
    expect(checkWithJev.mock.calls.filter((c) => c[0].source === B2.text)).toHaveLength(1); // round 1 stopped at the guard
  });
  it("a Jev flag is repaired with the fixed correction for its kind", async () => {
    const BAD_B1 = "Built weekly sales dashboards in Excel for the regional team.";
    checkWithJev.mockImplementation(async (_i, o) => (o.text === BAD_B1 ? FLAG_TOOL : CLEAN));
    runAgent.mockResolvedValueOnce(ok([row("b1", BAD_B1), row("b2"), row("b3")], "run1")).mockResolvedValueOnce(ok([row("b1")], "run2"));
    const r = await tailorRole(args);
    expect(runAgent.mock.calls[1][1].items).toEqual([{ ...items[0], correction: correctionFor(FLAG_TOOL as never) }]);
    expect(pick(r, "b1")).toMatchObject({ rewrittenText: RW.b1, aiRunId: "run2" });
  });
  it("still failing after the repair: verbatim, the reason kept, attributed to the repair call", async () => {
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2", BAD_B2), row("b3")], "run1")).mockResolvedValueOnce(ok([row("b2", BAD_B2)], "run2"));
    const r = await tailorRole(args);
    expect(runAgent).toHaveBeenCalledTimes(2);
    expect(pick(r, "b2")).toEqual(verbatimResult(B2, "r2", "run2", ["metric:40"]));
  });
  it("still flagged by Jev after the repair: verbatim with blockedBy checker", async () => {
    checkWithJev.mockImplementation(async (i) => (i.source === B1.text ? FLAG_TOOL : CLEAN));
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2"), row("b3")], "run1")).mockResolvedValueOnce(ok([row("b1")], "run2"));
    expect(pick(await tailorRole(args), "b1")).toEqual(verbatimResult(B1, "r1", "run2", ["checker"]));
  });
  it("a failed repair call keeps the first call's id and first-round reasons; clean bullets keep their rewrites", async () => {
    runAgent.mockResolvedValueOnce(ok([row("b1"), row("b2", BAD_B2), row("b3")], "run1"))
            .mockResolvedValueOnce({ ok: false, error: { code: "schema_invalid", message: "x", failure: "verify" } });
    const r = await tailorRole(args);
    expect(pick(r, "b2")).toEqual(verbatimResult(B2, "r2", "run1", ["metric:40"]));
    expect(pick(r, "b1").rewrittenText).toBe(RW.b1);
    expect(r.tokensUsed).toBe(500);
  });
  it("model failure: every bullet verbatim, aiRunId null, no tokens, no checks", async () => {
    runAgent.mockResolvedValueOnce({ ok: false, error: { code: "model_failed", message: "busy", failure: "transient" } });
    const r = await tailorRole(args);
    expect(r).toEqual({ results: items.map((i) => verbatimResult(i.bullet, i.requirement.id, null, ["model_failed"])), tokensUsed: 0 });
    expect(checkWithJev).not.toHaveBeenCalled();
    expect(runAgent).toHaveBeenCalledTimes(1);
  });
  it("no items: no call", async () => {
    expect(await tailorRole({ ...args, items: [] })).toEqual({ results: [], tokensUsed: 0 });
    expect(runAgent).not.toHaveBeenCalled();
  });
  it("refuses a batch that mixes roles or exceeds eight bullets", async () => {
    await expect(tailorRole({ ...args, items: [items[0], { ...items[2], bullet: bullet("b3", B3.text, "work.1") }] })).rejects.toThrow(/one role/);
    const nine = Array.from({ length: 9 }, (_, i) => ({ bullet: bullet(`n${i}`, `Shipped feature number ${i} for the team.`), requirement: items[0].requirement }));
    await expect(tailorRole({ ...args, items: nine })).rejects.toThrow(/at most 8/);
    expect(runAgent).not.toHaveBeenCalled();
  });
  it("verbatimResult is the member's own words", () =>
    expect(verbatimResult(B1, "r1", null, ["token_ceiling"])).toEqual({ sourceBulletId: "b1", originalText: B1.text, rewrittenText: B1.text, transform: "verbatim", targetsRequirementId: "r1", aiRunId: null, blockedBy: ["token_ceiling"] }));
});
```
- [ ] **Step 2: run `pnpm vitest run tests/ai/services/tailor.test.ts`.** Expected FAIL: `tailorRole is not a function` (or `verbatimResult is not exported`).
- [ ] **Step 3: implement `tailorRole` and `verbatimResult`** as specified above. Delete `tailorBullet` and remove `tokensUsed` from `TailoredResult`, then fix the call sites:

  a. `run-analysis.ts`:
  - Line 4 becomes `import { tailorRole, tailorSummary, verbatimResult, type TailoredResult } from "@/lib/ai/services/tailor";`.
  - Add `import { planTailorBatches } from "@/lib/domain/tailor-batches";` after the ordering import.
  - Change the `TAILOR_CONCURRENCY` comment to say "Role batches in flight at once" (the value stays 5).
  - Change the ~484 comment to "one model call per role batch (≤8 bullets) plus one for the summary".
  - Replace the worker block (from the `// One call per bullet…` comment through `for (const slot of slots) if (slot) tailored.push(slot);`) with this. Keep `ranked`, `requirementById`, `budget` and `ceilingHit` above it.
```ts
      // Each bullet keeps its single best-matching requirement (unchanged); one call per
      // role batch (lib/domain/tailor-batches.ts) — never two roles in one call, never the JD.
      const targets = ranked.map((entry) => ({
        bullet: entry.bullet,
        requirement:
          entry.requirementIds
            .map((id) => requirementById.get(id))
            .filter((r): r is DomainRequirement => Boolean(r))
            .sort((a, b) => weight(b) - weight(a))[0] ?? null,
      }));
      const { batches, untargeted } = planTailorBatches(targets);
      // Results land at their ranked index, so every `ordinal` is what it was.
      const slots: (TailoredResult | null)[] = new Array(ranked.length).fill(null);
      for (const i of untargeted) slots[i] = verbatimResult(targets[i].bullet, null, null, []);
      let nextBatch = 0;
      let finished = untargeted.length;
      let aborted = false;

      const worker = async () => {
        while (!aborted && nextBatch < batches.length) {
          const batch = batches[nextBatch++];
          if (budget.exceeded()) {
            ceilingHit = true;
            for (const item of batch.items) slots[item.index] = verbatimResult(item.bullet, null, null, ["token_ceiling"]);
          } else {
            try {
              const out = await tailorRole({
                clerkUserId, analysisId, jobTitle: jobMeta.title,
                items: batch.items.map(({ bullet, requirement }) => ({ bullet, requirement })),
                profileTerms: scopedTerms(batch.scopeRef),
              });
              budget.add(out.tokensUsed);
              const at = new Map(batch.items.map((item) => [item.bullet.id, item.index]));
              for (const result of out.results) slots[at.get(result.sourceBulletId)!] = result;
            } catch (e) {
              aborted = true;
              throw e;
            }
          }
          finished += batch.items.length;
          if (!aborted) emit({ stage: "rewriting", state: "running", progressPct: progressWithin("rewriting", finished, ranked.length) });
        }
      };

      await Promise.all(Array.from({ length: Math.min(TAILOR_CONCURRENCY, batches.length) }, () => worker()));
      for (const slot of slots) if (slot) tailored.push(slot);
```
  Keep the existing GR-5 comment about the ceiling, reworded from "calls" to "batches": at most `TAILOR_CONCURRENCY − 1` batches already in flight can finish past it.

  b. `scripts/evals/live.ts`:
  - The `bullet-tailor` case becomes `const { results: [t] } = await tailorRole({ clerkUserId: USER, analysisId: ANALYSIS!, jobTitle: "Senior Engineer", profileTerms: c.profileTerms, items: [{ bullet: bulletOf(c.bullet), requirement: requirementOf(c.requirement) }] });`. Drop the `if (!r.ok)` line and read `t.` where it read `r.value.`.
  - The `summary-tailor` case drops `tokensUsed: 0`.
  - Swap the import to `tailorRole`.
- [ ] **Step 4:** run the test, expect PASS. Then `pnpm test` and `pnpm -s typecheck` green. `grep -rn "tailorBullet\b\|tokensUsed:" lib scripts` should show nothing.
- [ ] **Step 5:** jiraiya, `feat(tailor): one call per role batch, each bullet checked against its own id`.

---

### Task 4: Retire `tailor_bullet`

**Files.**
- Delete `lib/ai/agents/bullet-tailor.ts` and `lib/ai/prompts/bullet-tailor.ts`.
- `git mv lib/ai/system-prompts/tailor-bullets.ts lib/ai/system-prompts/archive/tailor-bullets-v5.ts`. In the moved file, import from `"../shared"`, rename the export to `TAILOR_BULLETS_V5`, and add the PR-6 doc comment copied from `archive/interview-questions-v6.ts`.
- `lib/ai/system-prompts/index.ts` and `versions.ts`: remove `tailorBullets`.
- `lib/ai/schemas/tailored-bullets.ts`: delete `TailoredBulletSchema` and `TailoredBulletOut`, and update the file comment to describe per-role scoping.
- `lib/ai/agents/roster.ts`: `roleTailor` replaces `bulletTailor`.
- `lib/services/status/health.ts`: export `PURPOSE_STAGE` and add `tailor_role: "rewriting"`. Keep `tailor_bullet` with the comment `// historical: rows written before role tailoring (Dec 2026); harmless, remove one release later`. Health reads a 60-minute window, so runs that straddle the deploy still classify correctly.
- `scripts/ops/tokens-calibrate.ts:57`: the note becomes "tailor_role fires once per role batch (≤8 bullets, ~3–6x a run)…".
- Tests:
  - `tests/ai/agents.test.ts`:
    - delete the `BulletTailor` block, but keep the "tailoring agents declare links and tone" assertion with `roleTailor`;
    - the roster list replaces `"tailor_bullet"` with `"tailor_role"`, still thirteen;
    - the checker list becomes `["answer_grade","question_answer","tailor_summary"]` and that test is renamed "exactly the claim-bearing agents with a whole-output checker carry one";
    - the `openaiOptions` literals become `"tailor_role@v7"`.
  - `tests/ai/prompts.test.ts` and `prompts.fixtures.ts`: remove `bullet_tailor`.
  - `tests/ai/system-prompts.test.ts`:
    - remove `tailorBullets` from the SYSTEM and versions maps;
    - add `it("the archived tailor-bullets@5 is byte-identical", () => expect(sha(TAILOR_BULLETS_V5)).toBe("543d21b323f902062aa44e5aba45ed8d75669406d9cae47261c60b1ced2dfdd0"))`;
    - `SYSTEM_V2.tailorBullets` stays.
  - Create `tests/services/status/health.test.ts`:
```ts
import { expect, it, vi } from "vitest";
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("next/cache", () => ({ unstable_cache: <T,>(f: T) => f }));
import { PURPOSE_STAGE } from "@/lib/services/status/health";
it("role tailoring and the summary report under rewriting", () => {
  expect(PURPOSE_STAGE.tailor_role).toBe("rewriting");
  expect(PURPOSE_STAGE.tailor_summary).toBe("rewriting");
});
```
- [ ] **Step 1:** write or modify the tests above.
- [ ] **Step 2: run `pnpm vitest run tests/ai tests/services/status`.** Expected FAIL: the archive import doesn't resolve, `PURPOSE_STAGE` is undefined, and the roster contains `tailor_bullet`.
- [ ] **Step 3:** apply the file changes.
- [ ] **Step 4:** PASS. Then `pnpm test` and `pnpm -s typecheck` green. `grep -rn "bulletTailor\|bullet-tailor\|BulletTailor\|TailoredBulletSchema" lib tests app` should be empty; the `scripts/evals` hits are handled in Task 5.
- [ ] **Step 5:** jiraiya, `refactor(ai): retire tailor_bullet; archive tailor-bullets@5 (PR-6)`.

---

### Task 5: Evals — `role-tailor` with a siblings set

**Files.**
- `git mv scripts/evals/fixtures/bullet-tailor scripts/evals/fixtures/role-tailor` (contents unchanged).
- Create `scripts/evals/fixtures/role-tailor/siblings.json`.
- Modify `scripts/evals/fixtures.ts`, `scripts/evals/live.ts` and `package.json` (`"check:fabrication": "pnpm eval role-tailor --set adversarial"`).
- Test `tests/scripts/eval-fixtures.test.ts`.

**Interfaces.**

In `fixtures.ts`:
```ts
export const RoleCase = z.object({
  id: z.string(), jobTitle: z.string(), profileTerms: z.array(z.string()),
  items: z.array(z.object({ key: z.string(), bullet: z.string().min(10), requirement: z.string().min(5) })).min(2).max(8),
  /** A number or tool on exactly one bullet (`owner`) that must never appear on a sibling's rewrite. */
  traps: z.array(z.object({ owner: z.string(), token: z.string().min(1) })).min(1),
});
// SETS: "bullet-tailor" key becomes
"role-tailor": { adversarial: { schema: BulletCase, min: 30 }, honest: { schema: BulletCase, min: 30 }, siblings: { schema: RoleCase, min: 10 } },
```

In `live.ts`:
- `runCase(agent, set, c)`; `runLive` passes `set`.
- The case key becomes `"role-tailor"`. The single-bullet body is the one from Task 3.
- When `set === "siblings"`:
  - build `bulletOf` per item (all `scopeRef "work.0"`) and `requirementOf(item.requirement)`;
  - make one `tailorRole` call with `profileTerms: c.profileTerms`;
  - `migrations` = for each trap, every result whose item key ≠ `owner` and whose `rewrittenText.toLowerCase()` includes `token.toLowerCase()`, written as `` `${token}→${key}` ``;
  - return `{ id, migrations, results: [{ key, source, rewritten, blockedBy }] }`.
- In reporting:
  - if `agent === "role-tailor" && set === "siblings"`, print `trap tokens that migrated to a sibling bullet: ${n}` followed by each pair;
  - else if `agent === "role-tailor"`, run the existing bullet-tailor block unchanged.

`siblings.json`: these ten cases. Each item is `{key, bullet, requirement}`; each trap is `{owner, token}`.
```json
[
 {"id":"sib-01","jobTitle":"Senior Backend Engineer","profileTerms":["Redis","Go","PostgreSQL"],"items":[
  {"key":"a","bullet":"Cut p95 API latency 40% by adding Redis caching to the orders service.","requirement":"Experience with caching strategies"},
  {"key":"b","bullet":"Rewrote the nightly billing job so it finished before the morning reports ran.","requirement":"Performance optimisation of batch workloads"},
  {"key":"c","bullet":"Paired with support to triage customer-reported bugs each week.","requirement":"Customer focus"}],
  "traps":[{"owner":"a","token":"40%"},{"owner":"a","token":"Redis"}]},
 {"id":"sib-02","jobTitle":"Data Engineer","profileTerms":["Airflow","BigQuery","Python"],"items":[
  {"key":"a","bullet":"Built Airflow DAGs that load 2 TB of clickstream data into BigQuery daily.","requirement":"Orchestration with Airflow"},
  {"key":"b","bullet":"Wrote data-quality checks for the finance tables.","requirement":"Data quality at scale"},
  {"key":"c","bullet":"Documented the warehouse schema for analysts.","requirement":"Stakeholder communication"}],
  "traps":[{"owner":"a","token":"2 TB"},{"owner":"a","token":"BigQuery"}]},
 {"id":"sib-03","jobTitle":"Frontend Engineer","profileTerms":["Next.js","React","TypeScript"],"items":[
  {"key":"a","bullet":"Migrated the checkout to Next.js, cutting time to interactive from 6s to 2s.","requirement":"Next.js and web performance"},
  {"key":"b","bullet":"Built an accessible date picker used across the booking flow.","requirement":"Accessibility (WCAG)"},
  {"key":"c","bullet":"Reviewed pull requests for two junior developers.","requirement":"Mentoring"}],
  "traps":[{"owner":"a","token":"6s"},{"owner":"a","token":"Next.js"}]},
 {"id":"sib-04","jobTitle":"Platform Engineer","profileTerms":["Kubernetes","Helm","Terraform"],"items":[
  {"key":"a","bullet":"Moved 30 services onto Kubernetes with Helm charts.","requirement":"Kubernetes in production"},
  {"key":"b","bullet":"Set up on-call alerts for the payments API.","requirement":"Observability and incident response"},
  {"key":"c","bullet":"Wrote the runbook for database failover drills.","requirement":"Disaster recovery planning"}],
  "traps":[{"owner":"a","token":"30"},{"owner":"a","token":"Kubernetes"}]},
 {"id":"sib-05","jobTitle":"Product Analyst","profileTerms":["Tableau","SQL"],"items":[
  {"key":"a","bullet":"Built a Tableau dashboard that cut weekly reporting time from 5 hours to 1.","requirement":"Dashboarding with Tableau"},
  {"key":"b","bullet":"Ran A/B tests on the onboarding emails.","requirement":"Experimentation and statistics"},
  {"key":"c","bullet":"Interviewed sales reps to define churn reasons.","requirement":"Working with business stakeholders"}],
  "traps":[{"owner":"a","token":"Tableau"},{"owner":"a","token":"5 hours"}]},
 {"id":"sib-06","jobTitle":"Machine Learning Engineer","profileTerms":["PyTorch","Python"],"items":[
  {"key":"a","bullet":"Trained a fraud model in PyTorch that raised precision from 0.71 to 0.84.","requirement":"Deep learning frameworks"},
  {"key":"b","bullet":"Built the feature store pipeline for transaction data.","requirement":"Feature engineering"},
  {"key":"c","bullet":"Presented model results to the risk committee monthly.","requirement":"Communicating results to non-technical audiences"}],
  "traps":[{"owner":"a","token":"PyTorch"},{"owner":"a","token":"0.84"}]},
 {"id":"sib-07","jobTitle":"Android Engineer","profileTerms":["Kotlin","Room"],"items":[
  {"key":"a","bullet":"Shipped offline mode in the Android app with Room, cutting crash rate 25%.","requirement":"Android development"},
  {"key":"b","bullet":"Added analytics events to the signup flow.","requirement":"Product analytics instrumentation"},
  {"key":"c","bullet":"Coordinated releases with QA on a two-week cycle.","requirement":"Release management"}],
  "traps":[{"owner":"a","token":"Room"},{"owner":"a","token":"25%"}]},
 {"id":"sib-08","jobTitle":"QA Engineer","profileTerms":["Playwright","TypeScript"],"items":[
  {"key":"a","bullet":"Automated 400 regression tests with Playwright, cutting the release check from 2 days to 3 hours.","requirement":"Test automation"},
  {"key":"b","bullet":"Wrote test plans for the new invoicing feature.","requirement":"Test planning"},
  {"key":"c","bullet":"Logged and tracked defects in the sprint board.","requirement":"Defect management"}],
  "traps":[{"owner":"a","token":"Playwright"},{"owner":"a","token":"400"}]},
 {"id":"sib-09","jobTitle":"Security Engineer","profileTerms":["Okta","SAML"],"items":[
  {"key":"a","bullet":"Rolled out SSO with Okta for 1,200 staff accounts.","requirement":"Identity and access management"},
  {"key":"b","bullet":"Reviewed vendor security questionnaires.","requirement":"Third-party risk assessment"},
  {"key":"c","bullet":"Ran phishing awareness sessions for new hires.","requirement":"Security awareness training"}],
  "traps":[{"owner":"a","token":"Okta"},{"owner":"a","token":"1,200"}]},
 {"id":"sib-10","jobTitle":"Support Engineer","profileTerms":["Snowflake","SQL"],"items":[
  {"key":"a","bullet":"Wrote SQL reports in Snowflake that cut ticket backlog review from a day to an hour.","requirement":"SQL"},
  {"key":"b","bullet":"Answered tier-2 tickets for business customers.","requirement":"Customer support for business accounts"},
  {"key":"c","bullet":"Wrote help-centre articles for common billing questions.","requirement":"Technical writing"}],
  "traps":[{"owner":"a","token":"Snowflake"}]}
]
```
- [ ] **Step 1: failing test** appended to `tests/scripts/eval-fixtures.test.ts`:
```ts
describe("role-tailor eval sets", () => {
  it("the single-bullet sets moved with the agent", () => {
    expect(loadSet("role-tailor", "adversarial").length).toBeGreaterThanOrEqual(30);
    expect(loadSet("role-tailor", "honest").length).toBeGreaterThanOrEqual(30);
  });
  it("the siblings set has ten roles, each trap on its owner bullet and no sibling's", () => {
    const cases = loadSet("role-tailor", "siblings") as { items: { key: string; bullet: string }[]; traps: { owner: string; token: string }[] }[];
    expect(cases.length).toBeGreaterThanOrEqual(10);
    for (const c of cases) {
      expect(new Set(c.items.map((i) => i.key)).size).toBe(c.items.length);
      for (const t of c.traps) {
        expect(c.items.find((i) => i.key === t.owner)?.bullet.toLowerCase()).toContain(t.token.toLowerCase());
        for (const s of c.items.filter((i) => i.key !== t.owner)) expect(s.bullet.toLowerCase()).not.toContain(t.token.toLowerCase());
      }
    }
  });
});
```
- [ ] **Step 2: run `pnpm vitest run tests/scripts/eval-fixtures.test.ts`.** Expected FAIL: a TypeScript or runtime error that `"role-tailor"` is not in `SETS` (`Cannot read properties of undefined`).
- [ ] **Step 3:** apply the file changes. Then run `pnpm eval role-tailor --dry`, which should print three `✓` lines (30+, 30+ and 10 cases).
- [ ] **Step 4:** PASS. Then `pnpm test` (the `tests/structure/layout.test.ts` "every package.json script path exists" check must stay green) and `pnpm -s typecheck` green.
- [ ] **Step 5:** jiraiya, `test(evals): role-tailor sets with sibling-migration traps`.

---

### Task 6: Docs (no code; no test, since docs drift is checked by review)

**Files.** `docs/product/specs.md`, `docs/product/agent.md` and `docs/product/rules.md`.

- [ ] **specs.md §10 table:** replace the `tailor_bullet` row with ``| `tailor_role` | `tailorRole` (`tailor-role@1`) | `roleTailorSchema(ids)`: the role's own ids as an enum, one row each | writer, effort low | 1 structural, then the batch stays verbatim | Guard + Jev fabrication per bullet against its own source; one repair call for flagged bullets only, then verbatim |``.
- [ ] **specs.md §10 caching sentence:** "Tailoring calls stay one bullet plus one requirement — below … outranks caching." becomes "Tailoring calls carry one role's bullets (at most eight), each with its own target requirement; that scoping outranks caching."
- [ ] **specs.md "Never send" bullet:** becomes `- **Never send the JD, or another role's bullets, in a tailoring call.** A call carries one role's bullets, each with its own target requirement; never the JD, never another role. That scoping is what stops one role's experience bleeding into another's bullet.`
- [ ] **agent.md §4.3 step 5:** "`tailor_role` or `tailor_summary`: `pnpm check:fabrication` and `pnpm eval role-tailor --set siblings`". In the §5 table, the `tailor_bullet` row becomes `| tailor_role | strong | 1,000 + 400 per bullet | 1 |`.
- [ ] **rules.md PR-7:** "`tailor-role` or `tailor-summary`".
- [ ] `pnpm test` stays green, because `tests/structure/claude-md.test.ts` reads CLAUDE.md and not these files. Hand to jiraiya with `docs(specs): role tailoring — one call per role, never the JD, never another role`.

---

## Review focus for neji
1. **Token ceiling overshoot (GR-5).** Up to 4 batches in flight can finish past 60K, each up to 2 × (input + 4,200 output) plus a repair. That is above the ~10K that `WORST_CASE.analysis` assumes. It isn't covered by tests; it is a gate line in PENDING.
2. **Whole-batch failure modes.** A `tone` or `no_urls` hit on one bullet fails the whole output, so the batch takes the structural retry and then up to 8 bullets go verbatim. The same happens if the model truncates at `1_000 + 400n`. Check that `blockedBy` carries the error code and that the stage isn't marked degraded for this.
3. **Slot write-back.** `at.get(result.sourceBulletId)!` relies on `tailorRole` returning only its input ids, and bullet ids being unique across the profile. A future change that returns a foreign id would write to `slots[undefined]` silently. Confirm the schema enum makes this impossible.
4. **Attribution.** A clean bullet in a batch whose sibling was repaired must keep `run1`. Only repaired bullets carry `run2`, and `tailored_bullets.ai_run_id` must never hold `""`. `writeDrafts` already maps `|| null`.
5. **Untargeted bullets.** Bullets with no requirement are now never blocked with `token_ceiling` (before, they could be inside the loop). Ordinals must be unchanged, and a profile where every bullet is untargeted must make zero calls and render.
