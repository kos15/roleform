# Shared JD cache — implementation plan (2026-12-15)

> Decision: `hokage` (2026-12-15). Plan: `shikamaru`. Executed per task by `kakashi`, reviewed by `neji`, committed by `jiraiya` (CLAUDE.md §16). Part of [2026-12-15-cost-speed-prep-quality.md](2026-12-15-cost-speed-prep-quality.md).

**Goal:** stage ① (posting reader) reuses one verified reading of a posting across members, keyed by `analyses.content_hash` + `PROMPT_VERSIONS.analyzeJd` + the posting reader's model id. A hit makes no model call, writes no `ai_runs` row, and costs 0 tokens.

**Architecture:** pure half in `lib/domain/jd-cache.ts` (key, TTL, shareability); best-effort I/O in `lib/db/queries/jd-cache.ts`; `lib/ai/services/analyze-jd.ts` decides hit/miss. A hit is re-parsed by `JdAnalysisSchema` and its quotes re-verified against this member's text; any failure is a miss, and the miss overwrites. New table `jd_cache_entries`: no user id, RLS on with no policy, deleted for a member's own hashes before their analyses on account deletion.

**Facts checked while planning:**
- The posting reader's model role is `"writer-fast"`; the key reads `MODELS[postingReader.model]` so the id is never hand-written.
- `truncated` is already computed from the text (`stripBoilerplate(rawText).text.length > JD_MAX_CHARS`); a hit reuses that.
- JD tokens are metered from actual `ai_runs` rows (`lib/db/queries/tokens.ts`); `checkTokenAllowance(…,"analysis")` is a gate against `WORST_CASE.analysis`, not a charge. A hit writes no `ai_runs` row, so 0 JD tokens; the analysis is still counted (the `analyses` row is the charge).
- The Jev injection check runs inside `runAgent` (`lib/ai/agents/define.ts`); a hit never calls `runAgent`, so it is skipped (commented in code).
- `scripts/evals/live.ts:117` also calls `analyzeJd`; it passes `contentHash: null` so evals measure the model.
- Addition to the architect's design: `content_hash` lowercases and collapses whitespace, but `stripBoilerplate` splits on blank lines, so two members with one hash can send the model different text. On a hit, `postingReader.verify` (pure: every quote appears in the posting) is re-run against this member's own text; failure is a miss.

## Global constraints

- N6: a cached `result` re-enters only via `JdAnalysisSchema.safeParse`. Never cast.
- N7: logs carry counts and error *names* only — never posting text, quotes, company, title, or the hash.
- N10: `jd_cache_entries` RLS enabled + forced, no policy (shape of `job_listings`).
- N12/N24: the cache read is a DB read, no model call; TTL settled on read; no sweep job; `CRON_JOBS` unchanged.
- §3: only `meta.isJobPosting && meta.language === "en"` is ever written — a non-posting may be the member's personal document.
- Unchanged and still run on every hit: regex injection scan (`createAnalysis`), protected-characteristic filter (`run-analysis.ts` ~301), per-member dedupe (`findByContentHash`).
- §13 vocabulary: `JdCacheEntry`. CHECKs hand-added to the generated migration.
- Parallel plans: in `lib/services/pipeline/run-analysis.ts` touch only the `analyzeJd(...)` call in stage ①. Do not touch `app/(app)/analysis/[id]/preview/*` or `results-header.tsx`. Own migration folder.
- Never run `migrate dev`, `migrate deploy`, `db push`, `db execute`, or `pnpm build`.
- Every task ends green: `pnpm vitest run --pool=forks --poolOptions.forks.maxForks=2` (plain `pnpm test` can OOM here) and `pnpm -s typecheck`.

---

### Task 1: Pure key, TTL and shareability

**Files:** create `lib/domain/jd-cache.ts`, `tests/domain/jd-cache.test.ts`.

```ts
export const JD_CACHE_TTL_MS = 30 * 86_400_000;
export interface JdCacheKey { textHash: string; promptVersion: string; model: string }
/** Null when the hash is not 64 lowercase hex (mirrors the DB CHECK) or either string is empty. */
export function jdCacheKey(textHash: string | null, promptVersion: string, model: string): JdCacheKey | null;
/** now − writtenAt < TTL. */
export function isFresh(writtenAt: Date, now: Date): boolean;
/** Only an English job posting may enter a table other members read. */
export function isShareable(meta: { isJobPosting: boolean; language: string }): boolean;
```

- [ ] Step 1 — failing tests:
```ts
const NOW = new Date("2026-12-15T12:00:00Z"); const DAY = 86_400_000; const H = "a".repeat(64);
it("TTL is 30 days", () => expect(JD_CACHE_TTL_MS).toBe(30 * DAY));
it("fresh just inside 30 days, stale at exactly 30", () => {
  expect(isFresh(new Date(NOW.getTime() - 30 * DAY + 1), NOW)).toBe(true);
  expect(isFresh(new Date(NOW.getTime() - 30 * DAY), NOW)).toBe(false);
  expect(isFresh(NOW, NOW)).toBe(true);
});
it("key carries all three parts", () =>
  expect(jdCacheKey(H, "analyze-jd@4", "gpt-6-luna")).toEqual({ textHash: H, promptVersion: "analyze-jd@4", model: "gpt-6-luna" }));
it.each([[null], ["A".repeat(64)], ["a".repeat(63)], ["g".repeat(64)]])("hash %j → null", (h) =>
  expect(jdCacheKey(h, "analyze-jd@4", "gpt-6-luna")).toBeNull());
it("empty version or model → null", () => {
  expect(jdCacheKey(H, "", "m")).toBeNull(); expect(jdCacheKey(H, "v", "")).toBeNull();
});
it("only an English job posting is shareable", () => {
  expect(isShareable({ isJobPosting: true, language: "en" })).toBe(true);
  expect(isShareable({ isJobPosting: false, language: "en" })).toBe(false);
  expect(isShareable({ isJobPosting: true, language: "other" })).toBe(false);
});
```
- [ ] Step 2: `pnpm vitest run tests/domain/jd-cache.test.ts` → FAIL (`Failed to resolve import "@/lib/domain/jd-cache"`).
- [ ] Step 3: implement; header comment: PURE; key = analysis `content_hash` + prompt version + model, so a prompt or model change invalidates.
- [ ] Step 4: PASS; full suite + typecheck green.
- [ ] Commit: `feat(domain): jd-cache key, 30-day TTL and English-posting gate`.

### Task 2: Schema, migration, RLS

**Files:** `prisma/schema.prisma` (model directly after `model CatalogSync`); `lib/db/policies.sql` (new block after the job-listings `do $$ … end $$;`, before `-- storage RLS`); create `prisma/migrations/20261215020000_jd_cache_entries/migration.sql` (if the lazy-prep plan used that timestamp, take the next free `…0000` slot and update the test); create `tests/structure/jd-cache-schema.test.ts`.

```prisma
/// F2 shared reading of a posting. No clerk_user_id: keyed by analyses.content_hash.
/// Deleted per member on account deletion (app/actions/account.ts). RLS on, no policy.
model JdCacheEntry {
  id            String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  textHash      String    @map("text_hash")
  promptVersion String    @map("prompt_version")
  model         String
  result        Json
  hits          Int       @default(0)
  createdAt     DateTime  @default(now()) @map("created_at") @db.Timestamptz
  lastHitAt     DateTime? @map("last_hit_at") @db.Timestamptz

  @@unique([textHash, promptVersion, model], map: "jd_cache_entries_key")
  @@map("jd_cache_entries")
}
```

policies.sql block, with a comment: "jd_cache_entries is stage ①'s shared cache (F2): one verified posting reading per (text_hash, prompt_version, model), no clerk_user_id. Read and written only by lib/ai/services/analyze-jd.ts over Prisma, which bypasses RLS. RLS on, NO policy (N10)."
```sql
do $$
declare
  t text;
begin
  foreach t in array array['jd_cache_entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('drop policy if exists "public read" on public.%I', t);
  end loop;
end $$;
```

- [ ] Step 1 — failing test (`sourceOf` from `./files`):
```ts
const schema = sourceOf("prisma/schema.prisma"); const policies = sourceOf("lib/db/policies.sql");
const MIG = "prisma/migrations/20261215020000_jd_cache_entries/migration.sql";
const block = /^model JdCacheEntry \{[\s\S]*?^\}/m.exec(schema)?.[0] ?? "";
it("model maps to jd_cache_entries, has the three-part unique key and no user id", () => {
  expect(block).toContain('@@map("jd_cache_entries")');
  expect(block).toContain('@@unique([textHash, promptVersion, model], map: "jd_cache_entries_key")');
  expect(block).not.toMatch(/clerkUserId|clerk_user_id/);
});
it("RLS enabled and forced, no policy (N10)", () => {
  const doBlock = [...policies.matchAll(/do \$\$[\s\S]*?end \$\$;/g)].map((m) => m[0]).find((b) => b.includes("array['jd_cache_entries']")) ?? "";
  expect(doBlock).toContain("enable row level security");
  expect(doBlock).toContain("force row level security");
  expect(policies).not.toMatch(/create policy[^;]*on public\.jd_cache_entries/i);
});
it("migration creates the table, the unique key and the hand-added CHECKs", () => {
  const sql = sourceOf(MIG);
  expect(sql).toContain('CREATE TABLE "jd_cache_entries"');
  expect(sql).toContain('CREATE UNIQUE INDEX "jd_cache_entries_key" ON "jd_cache_entries"("text_hash", "prompt_version", "model")');
  expect(sql).toContain(`"jd_cache_entries_text_hash_hex" CHECK ("text_hash" ~ '^[0-9a-f]{64}$')`);
  expect(sql).toContain('"jd_cache_entries_hits_nonneg" CHECK ("hits" >= 0)');
  expect(sql).toContain(`"jd_cache_entries_result_object" CHECK (jsonb_typeof("result") = 'object')`);
});
```
- [ ] Step 2: `pnpm vitest run tests/structure/jd-cache-schema.test.ts` → FAIL (empty block; ENOENT).
- [ ] Step 3, in order:
  1. `cp prisma/schema.prisma "$SCRATCH/before.prisma"` (your scratchpad; NOT HEAD, so a parallel plan's uncommitted edit cannot leak into this diff).
  2. Add the model.
  3. `./node_modules/.bin/prisma migrate diff --from-schema "$SCRATCH/before.prisma" --to-schema prisma/schema.prisma --script > "$SCRATCH/diff.sql"`; drop any `Loaded Prisma config…` line. It must be exactly one `CREATE TABLE "jd_cache_entries"` (id UUID default gen_random_uuid(), text_hash TEXT, prompt_version TEXT, model TEXT, result JSONB, hits INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, last_hit_at TIMESTAMPTZ) plus the unique index; anything else → stop and report.
  4. `migration.sql` = header comment in the style of `20261026000000_catalog_syncs` (what, how generated, CHECKs hand-added, RLS lives in policies.sql) + the diff + `-- Hand-written below.` +
```sql
ALTER TABLE "jd_cache_entries" ADD CONSTRAINT "jd_cache_entries_text_hash_hex" CHECK ("text_hash" ~ '^[0-9a-f]{64}$');
ALTER TABLE "jd_cache_entries" ADD CONSTRAINT "jd_cache_entries_hits_nonneg" CHECK ("hits" >= 0);
ALTER TABLE "jd_cache_entries" ADD CONSTRAINT "jd_cache_entries_result_object" CHECK (jsonb_typeof("result") = 'object');
```
  5. Add the policies.sql block. 6. `pnpm db:generate` (gitignored `lib/generated` only).
- [ ] Step 4: PASS, and `tests/structure/catalog-sync-schema.test.ts` "every model table has RLS" still passes; full suite + typecheck green.
- [ ] Commit: `feat(db): jd_cache_entries (JdCacheEntry) shared posting cache, CHECKs, RLS on with no policy`.

### Task 3: Cache I/O

**Files:** create `lib/db/queries/jd-cache.ts`, `tests/db/queries/jd-cache.test.ts`.

`import "server-only"`; none of these throws except `jdCacheHashesFor`:
```ts
export async function readJdCache(key: JdCacheKey): Promise<{ id: string; result: unknown; createdAt: Date } | null>;
export async function recordJdCacheHit(id: string, now: Date): Promise<void>;
export async function writeJdCache(key: JdCacheKey, result: JdAnalysis, now: Date): Promise<void>;
export async function jdCacheHashesFor(clerkUserId: string): Promise<string[]>; // the member's analyses' content hashes
```
The first three catch and log `console.warn(\`[jd-cache] ${op} failed: ${e instanceof Error ? e.name : "unknown"}\`)` with op `read`/`hit`/`write` — never `e.message` (N7). `jdCacheHashesFor` does not catch (deletion must fail loudly). Write `result` as `result as unknown as Prisma.InputJsonValue` (`import type { Prisma } from "@/lib/generated/prisma/client"`).

- [ ] Step 1 — failing tests (`vi.hoisted` db with `jdCacheEntry: { findUnique, update, upsert }`, `analysis: { findMany }`; `vi.mock("@/lib/db", () => ({ db }))`; `KEY = { textHash: "a".repeat(64), promptVersion: "analyze-jd@4", model: "gpt-6-luna" }`, `NOW = new Date("2026-12-15T12:00:00Z")`, any valid `ANALYSIS`):
```ts
it("reads by the compound key", async () => {
  db.jdCacheEntry.findUnique.mockResolvedValue({ id: "e1", result: {}, createdAt: NOW });
  expect(await readJdCache(KEY)).toEqual({ id: "e1", result: {}, createdAt: NOW });
  expect(db.jdCacheEntry.findUnique).toHaveBeenCalledWith({ where: { textHash_promptVersion_model: KEY }, select: { id: true, result: true, createdAt: true } });
});
it("a failed read is a miss, logged by error name only", async () => {
  db.jdCacheEntry.findUnique.mockRejectedValue(Object.assign(new Error("secret posting text"), { name: "PrismaClientKnownRequestError" }));
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(await readJdCache(KEY)).toBeNull();
  expect(warn).toHaveBeenCalledWith("[jd-cache] read failed: PrismaClientKnownRequestError");
  expect(JSON.stringify(warn.mock.calls)).not.toContain("secret");
});
it("a hit bumps hits and last_hit_at", async () => {
  await recordJdCacheHit("e1", NOW);
  expect(db.jdCacheEntry.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { hits: { increment: 1 }, lastHitAt: NOW } });
});
it("a failed hit count does not throw", async () => {
  db.jdCacheEntry.update.mockRejectedValue(new Error("x"));
  await expect(recordJdCacheHit("e1", NOW)).resolves.toBeUndefined();
});
it("write upserts, overwriting result and written-at", async () => {
  await writeJdCache(KEY, ANALYSIS, NOW);
  expect(db.jdCacheEntry.upsert).toHaveBeenCalledWith({ where: { textHash_promptVersion_model: KEY },
    create: { ...KEY, result: ANALYSIS, createdAt: NOW }, update: { result: ANALYSIS, createdAt: NOW } });
});
it("a failed write does not throw", async () => {
  db.jdCacheEntry.upsert.mockRejectedValue(new Error("x"));
  await expect(writeJdCache(KEY, ANALYSIS, NOW)).resolves.toBeUndefined();
});
it("a member's hashes, scoped by subject", async () => {
  db.analysis.findMany.mockResolvedValue([{ contentHash: "b".repeat(64) }]);
  expect(await jdCacheHashesFor("user_1")).toEqual(["b".repeat(64)]);
  expect(db.analysis.findMany).toHaveBeenCalledWith({ where: { clerkUserId: "user_1" }, select: { contentHash: true } });
});
```
- [ ] Step 2: FAIL (unresolved import). Step 3: implement. Step 4: PASS; full suite + typecheck green.
- [ ] Commit: `feat(db): best-effort jd-cache queries (read, hit count, upsert, member hashes)`.

### Task 4: `analyzeJd` uses the cache

**Files:** `lib/ai/services/analyze-jd.ts`; `lib/services/pipeline/run-analysis.ts` (only the `analyzeJd(...)` call ~272); `scripts/evals/live.ts:117`; comments above `stripBoilerplate` in `lib/domain/jd-segment.ts` and `JD_MAX_CHARS` in `lib/domain/guardrails.ts`; create `tests/ai/analyze-jd.test.ts`; extend `tests/structure/jd-cache-schema.test.ts`.

```ts
export async function analyzeJd(args: {
  clerkUserId: string;
  analysisId: string;
  rawText: string;
  /** analyses.content_hash. Null bypasses the shared cache (evals measure the model). */
  contentHash: string | null;
}): Promise<Result<{ analysis: JdAnalysis; truncated: boolean; aiRunId: string | null; cached: boolean }>>
```

Algorithm, in order:
1. Compute `stripped`, `truncated`, `text` exactly as now. `now = new Date()`.
2. `key = jdCacheKey(args.contentHash, postingReader.promptVersion, MODELS[postingReader.model])`.
3. If `key`: `entry = await readJdCache(key)`. If `entry && isFresh(entry.createdAt, now)`: `parsed = JdAnalysisSchema.safeParse(entry.result)`; usable iff `parsed.success && isShareable(parsed.data.meta) && (await postingReader.verify?.(parsed.data, { text })) == null`. Usable → `await recordJdCacheHit(entry.id, now)`; `console.info(\`[jd-cache] hit requirements=${parsed.data.requirements.length}\`)`; return `ok({ analysis: parsed.data, truncated, aiRunId: null, cached: true })`. Not usable → `console.warn("[jd-cache] unusable entry")` and fall through. Comment on the hit branch: "The Jev injection check (runAgent, injection_jev) is skipped on a hit on purpose: it only flags (IN-5) and already ran on this identical text. The regex scan (createAnalysis) and the protected filter (run-analysis stage ①) still run on every hit."
4. Miss: `runAgent` as now; on error return it unchanged; then `if (key && isShareable(value.meta)) await writeJdCache(key, value, now)`; return `{ …, aiRunId: outcome.value.aiRunId, cached: false }`.

Comment at both `stripBoilerplate` and `JD_MAX_CHARS`: "Changing this changes what the posting reader sees while `content_hash` stays the same: bump `PROMPT_VERSIONS.analyzeJd` (the shared JD cache key) in the same commit."

- [ ] Step 1 — failing tests in `tests/ai/analyze-jd.test.ts`. Mocks as in `tests/ai/grade.test.ts`: `vi.mock("@/lib/ai/agents/define", async (o) => ({ ...(await o()), runAgent: vi.fn() }))`; `vi.mock("@/lib/ai/typesafe/jev", () => ({ jevAsk: vi.fn(async () => null), noulOf: vi.fn() }))`; `vi.mock("@/lib/db/queries/jd-cache", () => ({ readJdCache: vi.fn(), recordJdCacheHit: vi.fn(), writeJdCache: vi.fn() }))`.
  Fixtures: `POSTING = "Senior Backend Engineer at Acme.\n\nYou will own the payments API.\n\nRequirements:\n- 5+ years of Go in production\n- Experience with PostgreSQL at scale"`; `ANALYSIS` meta `{ company:"Acme", title:"Senior Backend Engineer", location:"", seniority:"senior", employmentType:"unstated", language:"en", isJobPosting:true }`, two requirements with evidenceQuotes `"5+ years of Go in production"` and `"Experience with PostgreSQL at scale"`, `usedRegions: ["Requirements"]`; `H = "a".repeat(64)`; `KEY = { textHash: H, promptVersion: PROMPT_VERSIONS.analyzeJd, model: MODELS[postingReader.model] }`; `args = { clerkUserId: "u", analysisId: "an1", rawText: POSTING, contentHash: H }`; `runAgent` → `{ ok: true, value: { value: ANALYSIS, aiRunId: "run1" } }`.
  1. fresh hit returns the cached reading, no model call, no ai_runs row: `readJdCache` → `{ id:"e1", result: ANALYSIS, createdAt: new Date() }` → result `{ ok: true, value: { analysis: ANALYSIS, truncated: false, aiRunId: null, cached: true } }`; `runAgent` not called; `readJdCache` called with `KEY`; `recordJdCacheHit("e1", any Date)`; `writeJdCache` not called.
  2. a hit logs a count only: `console.info` called with `"[jd-cache] hit requirements=2"`; JSON of info/warn calls contains neither `"Acme"` nor `"Go"`.
  3. truncated computed from this member's text on a hit: `rawText: POSTING + "\n\n" + "x".repeat(JD_MAX_CHARS)` → `cached: true, truncated: true`.
  4. a 31-day-old entry is a miss and is overwritten: `runAgent` once; `cached: false`; `aiRunId: "run1"`; `writeJdCache(KEY, ANALYSIS, any Date)`.
  5. an entry that no longer parses (`{ junk: true }`) is a miss and is overwritten; `recordJdCacheHit` not called; `console.warn("[jd-cache] unusable entry")`.
  6. a cached quote absent from this member's text (first quote → `"Kubernetes operators in anger"`) is a miss: `runAgent` called; `cached: false`.
  7. `it.each([[{ isJobPosting: false, language: "en" }], [{ isJobPosting: true, language: "other" }]])` a miss that is not an English posting is never written.
  8. `contentHash: null` never touches the cache: read/write not called; `runAgent` called.
  9. an agent error passes through and nothing is written.
  Structure test addition:
```ts
it("both inputs to the reader's text name the version bump", () => {
  for (const f of ["lib/domain/jd-segment.ts", "lib/domain/guardrails.ts"]) expect(sourceOf(f)).toContain("PROMPT_VERSIONS.analyzeJd");
});
```
- [ ] Step 2: FAIL. Step 3: implement (imports `JdAnalysisSchema` from `../schemas/jd-analysis`, `MODELS` from `../openai/models`, the domain and query helpers); typecheck then fails at `run-analysis.ts:272` and `scripts/evals/live.ts:117` — fix with `contentHash: analysis.contentHash` and `contentHash: null`; nothing else in run-analysis.ts. Step 4: green.
- [ ] Commit: `feat(ai): analyzeJd reads and writes the shared JD cache; stage ① passes content_hash`.

### Task 5: Account deletion clears the member's cached readings first

**Files:** `app/actions/account.ts` (`deleteAccount`), `app/api/webhooks/clerk/delete.ts` (`deleteEverythingFor`); create `tests/app/account-deletion.test.ts`.

In both: before `db.$transaction([...])`, `const hashes = await jdCacheHashesFor(clerkUserId);` and make the FIRST array element `db.jdCacheEntry.deleteMany({ where: { textHash: { in: hashes } } })`, commented: "JD text is user data (specs §11) and cached quotes are verbatim: the shared readings of this member's postings go before the analyses that name their hashes."

- [ ] Step 1 — failing tests. Mocks: `vi.hoisted` db with `$transaction: vi.fn(async (ops) => ops)`, `analysis: { findMany, deleteMany: vi.fn(() => "analyses") }`, `jdCacheEntry: { deleteMany: vi.fn(() => "jd_cache") }`, `export`/`portfolioSite`/`masterProfile`/`sourceDocument`/`aiRun` each `{ deleteMany: vi.fn(() => "<name>") }`, `contactMessage: { updateMany: vi.fn(() => "contact") }`, `user: { deleteMany: vi.fn(() => "user") }` (read both files and mock exactly the models they touch); `vi.mock("@/lib/db")`; `vi.mock("@/lib/supabase/storage", () => ({ BUCKET_EXPORTS: "exports", BUCKET_RESUMES: "resume", removePrefix: vi.fn(async () => 0) }))`; `vi.mock("@/lib/services/auth", () => ({ requireUser: vi.fn(async () => ({ ok: true, value: "user_1" })) }))`; `vi.mock("@/lib/services/account/name", () => ({ setClerkName: vi.fn() }))`; `vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))`.
```ts
const H1 = "a".repeat(64), H2 = "b".repeat(64);
it.each([["deleteAccount", () => deleteAccount()], ["deleteEverythingFor", () => deleteEverythingFor("user_1")]])(
  "%s deletes the member's cached readings before their analyses", async (_n, run) => {
    db.analysis.findMany.mockResolvedValue([{ contentHash: H1 }, { contentHash: H2 }]);
    await run();
    expect(db.analysis.findMany).toHaveBeenCalledWith({ where: { clerkUserId: "user_1" }, select: { contentHash: true } });
    expect(db.jdCacheEntry.deleteMany).toHaveBeenCalledWith({ where: { textHash: { in: [H1, H2] } } });
    const ops = db.$transaction.mock.calls[0][0] as string[];
    expect(ops[0]).toBe("jd_cache");
    expect(ops.indexOf("jd_cache")).toBeLessThan(ops.indexOf("analyses"));
    expect(db.analysis.findMany.mock.invocationCallOrder[0]).toBeLessThan(db.analysis.deleteMany.mock.invocationCallOrder[0]);
  });
it("a member with no analyses matches no cache rows (never an empty where)", async () => {
  db.analysis.findMany.mockResolvedValue([]);
  await deleteEverythingFor("user_1");
  expect(db.jdCacheEntry.deleteMany).toHaveBeenCalledWith({ where: { textHash: { in: [] } } });
});
```
- [ ] Step 2: FAIL. Step 3: implement (import `jdCacheHashesFor` from `@/lib/db/queries/jd-cache`). Step 4: green.
- [ ] Commit: `fix(account): delete a member's shared JD readings before their analyses`.

### Task 6: Docs

**Files:** `CLAUDE.md` (§12, §13), `docs/product/specs.md` (F2, data model), `tests/structure/jd-cache-schema.test.ts`.

- [ ] Step 1 — failing test:
```ts
it("CLAUDE.md names JdCacheEntry and the cross-user cache; specs F2 describes it", () => {
  const doc = sourceOf("CLAUDE.md");
  expect(doc).toContain("`JdCacheEntry`");
  expect(doc).toMatch(/Cache JD analysis\*\* — cross-user since 2026-12-15/);
  expect(sourceOf("docs/product/specs.md")).toContain("jd_cache_entries");
});
```
- [ ] Step 2: FAIL. Step 3 — edits (no new backticked repo paths in CLAUDE.md; `claude-md.test.ts` checks every one exists):
  - §12: replace the "Cache JD analysis" line with: `- **Cache JD analysis** — cross-user since 2026-12-15 (owner decision): keyed by \`content_hash\` + prompt version + model, 30-day TTL on read, English postings only. \`jd_cache_entries.hits\` measures how often postings genuinely recur — read it before widening or dropping the cache.`
  - §13: in the CatalogSync line change the closing `append-only).` to `append-only),` and add a next line at the same two-space indent: `  and for the shared posting cache (F2) \`JdCacheEntry\` (one verified reading per posting text × prompt version × model; no user id).`
  - specs F2: after the **Acceptance** line add a **Shared reading (2026-12-15)** paragraph: the key; prompt or model change invalidates; 30-day TTL settled on read, no sweep; written only for an English job posting; a hit is re-parsed by `JdAnalysisSchema` and every quote re-checked against this member's own text, else a miss that overwrites; a hit writes no `ai_runs` row (0 tokens) but still uses one analysis; the Jev injection flag is skipped on a hit while the regex scan, protected filter and per-member dedupe still run; deleted on account deletion for every hash the member's analyses carry.
  - specs data model, after the `job_search_hits` block:
```
jd_cache_entries                       -- F2. Shared posting readings, no user id. RLS on, NO policy.
  id, text_hash text                   -- = analyses.content_hash. CHECK ~ '^[0-9a-f]{64}$'
  prompt_version text, model text      -- part of the key: a prompt or model change is a miss
  result jsonb                         -- CHECK object; re-parsed by JdAnalysisSchema on every read
  hits int default 0, created_at, last_hit_at null   -- CHECK hits ≥ 0; TTL 30 days on read
  UNIQUE (text_hash, prompt_version, model)
```
- [ ] Step 4: this test and `tests/structure/claude-md.test.ts` pass; full suite + typecheck green.
- [ ] Commit: `docs: shared JD cache in CLAUDE.md §12/§13 and specs F2`.

## Review focus for neji

1. Whole-table deletion: any path reaching `jdCacheEntry.deleteMany` with `where: {}` or `textHash: { in: undefined }` wipes everyone's cache. Task 5 pins the exact `where`; check nothing else builds it.
2. A non-posting in the shared table: the only `writeJdCache` call sits behind both `key` (contentHash non-null) and `isShareable`; nothing writes on the `runAgent` error path or on a hit.
3. Residual gap: re-running `verify` on a hit catches a quote outside this member's text, but not a reading of a shorter text that misses requirements only a longer same-hash text has; `evidenceQuote` casing comes from the first member read. Accepted; flag if seen.
4. N7: only `[jd-cache] hit requirements=N`, `[jd-cache] unusable entry`, `[jd-cache] <op> failed: <ErrorName>` may print.
5. Parallel edits: the `run-analysis.ts` diff is the one `analyzeJd(...)` call; the migration SQL contains only `jd_cache_entries`.
