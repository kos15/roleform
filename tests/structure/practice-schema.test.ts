/**
 * F34: interview practice. The tables, the hand CHECKs, RLS, the smoke cases and the
 * `answer_grading` switch (N10, N22, CLAUDE.md §13).
 */
import { describe, expect, it } from "vitest";
import { FEATURES } from "@/lib/domain/features";
import { sourceOf } from "./files";

const schema = sourceOf("prisma/schema.prisma");
const MIG = "prisma/migrations/20261203000000_interview_practice/migration.sql";
const model = (n: string) => new RegExp(`^model ${n} \\{[\\s\\S]*?^\\}`, "m").exec(schema)?.[0] ?? "";
const CHECKS = ["interview_questions_checkpoints","interview_questions_follow_ups","interview_questions_red_flag_len","interview_questions_practice_shape",
  "question_practice_notes_len","practice_attempts_ticks","practice_attempts_ticks_rated","practice_attempts_seconds","practice_attempts_answer_len",
  "practice_attempts_grade_shape","practice_attempts_not_empty","users_cap_grades","workspace_settings_cap_grades","plan_configs_cap_grades"];

describe("F34 interview practice schema", () => {
  it("rating enum and two member-owned tables", () => {
    expect(schema).toMatch(/enum PracticeRating \{\s*weak\s+shaky\s+nailed\s+@@map\("practice_rating"\)/);
    expect(model("QuestionPractice")).toMatch(/@@map\("question_practice"\)/);
    expect(model("QuestionPractice")).toMatch(/@unique\(map: "question_practice_question"\)/);
    const pa = model("PracticeAttempt");
    expect(pa).toMatch(/@@map\("practice_attempts"\)/);
    expect(pa).toMatch(/answerText\s+String\?\s+@map\("answer_text"\)/);
    expect(pa).toMatch(/gradedAt\s+DateTime\?\s+@map\("graded_at"\)\s+@db\.Timestamptz/);
    expect(pa).toMatch(/onDelete: SetNull/);
    expect(pa).toMatch(/practice_attempts_user_graded_idx/);
  });
  it("questions carry checkpoints, follow-ups and a red flag", () => {
    const iq = model("InterviewQuestion");
    expect(iq).toMatch(/checkpoints\s+String\[\]\s+@default\(\[\]\)/);
    expect(iq).toMatch(/followUps\s+String\[\]\s+@default\(\[\]\)\s+@map\("follow_ups"\)/);
    expect(iq).toMatch(/redFlag\s+String\?\s+@map\("red_flag"\)/);
  });
  it("cap_grades on users, workspace defaults and plan configs", () =>
    expect(schema.match(/capGrades\s+Int\s+@default\(0\)\s+@map\("cap_grades"\)/g)).toHaveLength(3));
  it("the migration carries every hand CHECK, and none on ai_run_id", () => {
    const mig = sourceOf(MIG);
    for (const c of CHECKS) expect(mig, c).toContain(`"${c}"`);
    expect(mig).not.toMatch(/CHECK\s*\([^;]*ai_run_id/);
    expect(mig).toMatch(/CREATE TYPE "practice_rating" AS ENUM \('weak', 'shaky', 'nailed'\)/);
    expect(mig).toMatch(/ALTER TYPE "feature_key" ADD VALUE 'answer_grading'/);
  });
  it("the array columns are NOT NULL, so a NULL cannot slip past a cardinality CHECK", () => {
    const mig = sourceOf(MIG);
    for (const [t, c] of [["interview_questions", "checkpoints"], ["interview_questions", "follow_ups"], ["practice_attempts", "checkpoints_ticked"]])
      expect(mig).toContain(`ALTER TABLE "${t}" ALTER COLUMN "${c}" SET NOT NULL;`);
  });
  it("sets paid caps and raises, never lowers, the hidden ceiling", () => {
    const mig = sourceOf(MIG);
    expect(mig).toMatch(/UPDATE "users" SET "cap_grades" = 30\s+WHERE "plan" = 'pro'/);
    expect(mig).toMatch(/UPDATE "users" SET "cap_grades" = 150 WHERE "plan" = 'ultra'/);
    expect(mig).toMatch(/UPDATE "plan_configs" SET "cap_grades" = 30\s+WHERE "id" = 'pro'/);
    expect(mig).toMatch(/UPDATE "plan_configs" SET "cap_grades" = 150 WHERE "id" = 'ultra'/);
    expect(mig.match(/GREATEST\("cap_tokens", 7470000\)/g)).toHaveLength(2);
    expect(mig.match(/GREATEST\("cap_tokens", 28940000\)/g)).toHaveLength(2);
  });
  it("RLS lists both tables under an F34 comment (N10)", () =>
    expect(sourceOf("lib/db/policies.sql")).toMatch(/-- F34: interview practice[^\n]*\n\s*'question_practice',\s*'practice_attempts'/));
  it("the smoke test tries one bad insert per new CHECK", () => {
    const smoke = sourceOf("scripts/db/smoke-constraints.ts");
    for (const c of CHECKS) expect(smoke, c).toContain(c);
  });
  it("Grade me has a site-wide switch", () => {
    expect(schema).toMatch(/enum FeatureKey \{[^}]*\banswer_grading\b/);
    expect(FEATURES.find((f) => f.key === "answer_grading")).toEqual({ key: "answer_grading", label: "Grade me (practice)",
      description: "The graded-answer call in interview practice. Off hides Grade me; practice, ratings and past grades stay." });
  });
});
