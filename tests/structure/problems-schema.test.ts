/** F35: the practice library's tables, hand CHECKs, RLS, smoke cases, deletion and switch (N7, N10, §13). */
import { describe, expect, it } from "vitest";
import { FEATURES } from "@/lib/domain/features";
import { MAX_CODE_CHARS } from "@/lib/domain/drill";
import { MAX_NOTES_CHARS, MAX_PROBLEM_SECONDS } from "@/lib/domain/problems";
import { filesUnder, importsOf, sourceOf } from "./files";

const schema = sourceOf("prisma/schema.prisma");
const mig = sourceOf("prisma/migrations/20261222000000_practice_library/migration.sql");
const CHECKS = ["problem_progress_slug", "problem_progress_notes_len", "problem_submissions_slug", "problem_submissions_language",
  "problem_submissions_code_len", "problem_submissions_counts", "problem_submissions_seconds"];

describe("F35 practice library schema", () => {
  it("has two member-owned tables, one progress row per problem", () => {
    expect(schema).toMatch(/model ProblemProgress \{[\s\S]*?@@unique\(\[clerkUserId, slug\], map: "problem_progress_user_slug"\)/);
    expect(schema).toMatch(/model ProblemSubmission \{[\s\S]*?@@map\("problem_submissions"\)/);
  });
  it("carries every hand CHECK, and the smoke test tries each", () => {
    const smoke = sourceOf("scripts/db/smoke-constraints.ts");
    for (const c of CHECKS) {
      expect(mig, c).toContain(`"${c}"`);
      expect(smoke, c).toContain(c);
    }
  });
  it("keeps the database bounds equal to the ones the app checks", () => {
    expect(mig).toContain(`BETWEEN 1 AND ${MAX_CODE_CHARS}`);
    expect(mig).toContain(`<= ${MAX_NOTES_CHARS}`);
    expect(mig).toContain(`BETWEEN 0 AND ${MAX_PROBLEM_SECONDS}`);
  });
  it("RLS lists both tables (N10)", () =>
    expect(sourceOf("lib/db/policies.sql")).toMatch(/-- F35:[^\n]*\n\s*'problem_progress',\s*'problem_submissions'/));
  it("both ways of deleting an account delete the code and the notes (N7)", () => {
    for (const f of ["app/actions/account.ts", "app/api/webhooks/clerk/delete.ts"]) {
      expect(sourceOf(f), f).toContain("db.problemSubmission.deleteMany({ where: { clerkUserId } })");
      expect(sourceOf(f), f).toContain("db.problemProgress.deleteMany({ where: { clerkUserId } })");
    }
  });
  it("has a site-wide switch", () => {
    expect(schema).toMatch(/enum FeatureKey \{[^}]*\bproblems\b/);
    expect(mig).toContain(`ALTER TYPE "feature_key" ADD VALUE 'problems'`);
    expect(FEATURES.some((f) => f.key === "problems")).toBe(true);
  });
  it("ships the sandbox's wasm with the practice route", () =>
    expect(sourceOf("next.config.ts")).toMatch(/"\/practice\/\*\*": \[[^\]]*quickjs-wasmfile/));
  it("no client file loads the library, which holds every answer", () => {
    for (const f of filesUnder("app/(app)/practice").filter((f) => /^\s*["']use client/.test(sourceOf(f)))) {
      expect(importsOf(f).filter((s) => /lib\/(drill|db)|supabase\/admin/.test(s)), f).toEqual([]);
    }
  });
  it("never logs (N7)", () => {
    for (const f of ["app/actions/problems.ts", "lib/db/queries/problems.ts", ...filesUnder("app/(app)/practice")]) {
      expect(sourceOf(f), f).not.toMatch(/\bconsole\./);
    }
  });
});
