/**
 * jd_cache_entries (F2) is the shared posting cache: no user id, RLS on with no
 * policy (N10), CHECKs hand-added to the migration (CLAUDE.md §13).
 */
import { describe, expect, it } from "vitest";
import { sourceOf } from "./files";

const schema = sourceOf("prisma/schema.prisma");
const policies = sourceOf("lib/db/policies.sql");
const MIG = "prisma/migrations/20261215020000_jd_cache_entries/migration.sql";
const block = /^model JdCacheEntry \{[\s\S]*?^\}/m.exec(schema)?.[0] ?? "";

describe("jd_cache_entries", () => {
  it("model maps to jd_cache_entries, has the three-part unique key and no user id", () => {
    expect(block).toContain('@@map("jd_cache_entries")');
    expect(block).toContain('@@unique([textHash, promptVersion, model], map: "jd_cache_entries_key")');
    expect(block).not.toMatch(/clerkUserId|clerk_user_id/);
  });
  it("RLS enabled and forced, no policy (N10)", () => {
    const doBlock =
      [...policies.matchAll(/do \$\$[\s\S]*?end \$\$;/g)].map((m) => m[0]).find((b) => b.includes("array['jd_cache_entries']")) ?? "";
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
});

describe("the posting reader's text inputs", () => {
  it("both inputs to the reader's text name the version bump", () => {
    for (const f of ["lib/domain/jd-segment.ts", "lib/domain/guardrails.ts"]) expect(sourceOf(f)).toContain("PROMPT_VERSIONS.analyzeJd");
  });
});

describe("docs", () => {
  it("CLAUDE.md names JdCacheEntry and the cross-user cache; specs F2 describes it", () => {
    const doc = sourceOf("CLAUDE.md");
    expect(doc).toContain("`JdCacheEntry`");
    expect(doc).toMatch(/Cache JD analysis\*\* — cross-user since 2026-12-15/);
    expect(sourceOf("docs/product/specs.md")).toContain("jd_cache_entries");
  });
});
