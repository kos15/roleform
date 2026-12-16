/**
 * Prep and Learning are drawn on first open. Each stage records its outcome on
 * `analyses` because a zero-gap posting writes no plan row; the claim itself is
 * `running_at`. The CHECKs and backfill are hand-added (CLAUDE.md §13).
 */
import { describe, expect, it } from "vitest";
import { sourceOf } from "./files";

const MIG = "prisma/migrations/20261215000000_lazy_prep_learning/migration.sql";
const analysis = /^model Analysis \{[\s\S]*?^\}/m.exec(sourceOf("prisma/schema.prisma"))![0];

describe("lazy stage markers", () => {
  it("Analysis carries one generated and one failed marker per lazy stage", () => {
    for (const [f, c] of [
      ["prepGeneratedAt", "prep_generated_at"],
      ["prepFailedAt", "prep_failed_at"],
      ["learningGeneratedAt", "learning_generated_at"],
      ["learningFailedAt", "learning_failed_at"],
    ])
      expect(analysis).toMatch(new RegExp(`${f}\\s+DateTime\\?\\s+@map\\("${c}"\\)\\s+@db\\.Timestamptz`));
  });

  it("the migration adds the columns, the one-outcome CHECKs and the backfill", () => {
    const sql = sourceOf(MIG);
    for (const c of ["prep_generated_at", "prep_failed_at", "learning_generated_at", "learning_failed_at"])
      expect(sql).toMatch(new RegExp(`ADD COLUMN\\s+"${c}" TIMESTAMPTZ`));
    expect(sql).toContain(
      `ALTER TABLE "analyses" ADD CONSTRAINT "analyses_prep_one_outcome" CHECK ("prep_generated_at" IS NULL OR "prep_failed_at" IS NULL);`,
    );
    expect(sql).toContain(
      `ALTER TABLE "analyses" ADD CONSTRAINT "analyses_learning_one_outcome" CHECK ("learning_generated_at" IS NULL OR "learning_failed_at" IS NULL);`,
    );
    expect(sql).toMatch(
      /UPDATE "analyses" a SET "prep_generated_at" = a\."created_at"\s+WHERE EXISTS \(SELECT 1 FROM "interview_questions" q WHERE q\."analysis_id" = a\."id"\);/,
    );
    expect(sql).toMatch(
      /UPDATE "analyses" a SET "learning_generated_at" = a\."created_at"\s+WHERE EXISTS \(SELECT 1 FROM "learning_plans" p WHERE p\."analysis_id" = a\."id"\);/,
    );
    expect(sql).toMatch(
      /UPDATE "analyses" a SET "prep_failed_at" = now\(\)\s+WHERE a\."status" = 'ready'\s+AND NOT EXISTS \(SELECT 1 FROM "interview_questions" q WHERE q\."analysis_id" = a\."id"\);/,
    );
    expect(sql).not.toMatch(/SET "learning_failed_at"/);
  });

  it("the smoke test tries one bad insert per new CHECK", () => {
    const smoke = sourceOf("scripts/db/smoke-constraints.ts");
    for (const c of ["analyses_prep_one_outcome", "analyses_learning_one_outcome"]) expect(smoke).toContain(c);
  });
});
