-- CreateEnum
CREATE TYPE "practice_rating" AS ENUM ('weak', 'shaky', 'nailed');

-- AlterEnum
ALTER TYPE "feature_key" ADD VALUE 'answer_grading';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "cap_grades" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "workspace_settings" ADD COLUMN     "cap_grades" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "plan_configs" ADD COLUMN     "cap_grades" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "interview_questions" ADD COLUMN     "checkpoints" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "follow_ups" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "red_flag" TEXT;

-- CreateTable
CREATE TABLE "question_practice" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clerk_user_id" TEXT NOT NULL,
    "analysis_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "starred" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "question_practice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "practice_attempts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clerk_user_id" TEXT NOT NULL,
    "analysis_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "rating" "practice_rating",
    "checkpoints_ticked" BOOLEAN[] DEFAULT ARRAY[]::BOOLEAN[],
    "seconds_used" INTEGER,
    "answer_text" TEXT,
    "grade" JSONB,
    "graded_at" TIMESTAMPTZ,
    "ai_run_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "practice_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "question_practice_question" ON "question_practice"("question_id");

-- CreateIndex
CREATE INDEX "question_practice_analysis_idx" ON "question_practice"("analysis_id");

-- CreateIndex
CREATE INDEX "practice_attempts_question_idx" ON "practice_attempts"("question_id", "created_at");

-- CreateIndex
CREATE INDEX "practice_attempts_analysis_idx" ON "practice_attempts"("analysis_id", "created_at");

-- CreateIndex
CREATE INDEX "practice_attempts_user_graded_idx" ON "practice_attempts"("clerk_user_id", "graded_at");

-- AddForeignKey
ALTER TABLE "question_practice" ADD CONSTRAINT "question_practice_analysis_id_fkey" FOREIGN KEY ("analysis_id") REFERENCES "analyses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_practice" ADD CONSTRAINT "question_practice_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "interview_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_analysis_id_fkey" FOREIGN KEY ("analysis_id") REFERENCES "analyses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "interview_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_ai_run_id_fkey" FOREIGN KEY ("ai_run_id") REFERENCES "ai_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- F34 interview practice: hand-added CHECKs and data (CLAUDE.md §13), after the
-- style of 20261021020000_practice_quota. `cardinality`, never `array_length`, for
-- the reason on CoverageItem (the latter is NULL on an empty array and a NULL
-- CHECK passes). There is deliberately NO CHECK on practice_attempts.ai_run_id:
-- its FK is SET NULL and a CHECK on it would break account deletion.

-- Question checkpoints, follow-ups and red flag travel together or not at all
-- (a question written before F34 has none of them).
ALTER TABLE "interview_questions" ADD CONSTRAINT "interview_questions_checkpoints" CHECK (cardinality("checkpoints") IN (0, 3));
ALTER TABLE "interview_questions" ADD CONSTRAINT "interview_questions_follow_ups" CHECK (cardinality("follow_ups") <= 3);
ALTER TABLE "interview_questions" ADD CONSTRAINT "interview_questions_red_flag_len" CHECK ("red_flag" IS NULL OR char_length("red_flag") BETWEEN 10 AND 240);
ALTER TABLE "interview_questions" ADD CONSTRAINT "interview_questions_practice_shape" CHECK ((cardinality("checkpoints") = 0) = ("red_flag" IS NULL) AND (cardinality("checkpoints") = 0) = (cardinality("follow_ups") = 0));

-- The member's notes.
ALTER TABLE "question_practice" ADD CONSTRAINT "question_practice_notes_len" CHECK (char_length("notes") <= 2000);

-- Attempts: ticks are three and come with a rating (N15), the clock is bounded,
-- a typed answer, its grade and its time exist together, and a row says something.
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_ticks" CHECK (cardinality("checkpoints_ticked") IN (0, 3));
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_ticks_rated" CHECK (cardinality("checkpoints_ticked") = 0 OR "rating" IS NOT NULL);
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_seconds" CHECK ("seconds_used" IS NULL OR "seconds_used" BETWEEN 0 AND 3600);
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_answer_len" CHECK ("answer_text" IS NULL OR char_length("answer_text") BETWEEN 1 AND 4000);
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_grade_shape" CHECK (("answer_text" IS NULL) = ("grade" IS NULL) AND ("grade" IS NULL) = ("graded_at" IS NULL));
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_not_empty" CHECK ("rating" IS NOT NULL OR "graded_at" IS NOT NULL);

-- Graded answers per cycle (the `grades` quota). Bounds mirror lib/domain/quotas.ts.
ALTER TABLE "users" ADD CONSTRAINT "users_cap_grades" CHECK ("cap_grades" BETWEEN 0 AND 200);
ALTER TABLE "workspace_settings" ADD CONSTRAINT "workspace_settings_cap_grades" CHECK ("cap_grades" BETWEEN 0 AND 200);
ALTER TABLE "plan_configs" ADD CONSTRAINT "plan_configs_cap_grades" CHECK ("cap_grades" BETWEEN 0 AND 200);

-- Existing rows sit on the DEFAULT (0) whatever their plan, so set them once from
-- the plan they carry — the numbers `PLANS` writes on every purchase from here on.
UPDATE "users" SET "cap_grades" = 30  WHERE "plan" = 'pro';
UPDATE "users" SET "cap_grades" = 150 WHERE "plan" = 'ultra';
UPDATE "plan_configs" SET "cap_grades" = 30  WHERE "id" = 'pro';
UPDATE "plan_configs" SET "cap_grades" = 150 WHERE "id" = 'ultra';

-- The hidden token ceiling rises so every printed count still binds first (N22).
-- Raised, never lowered: a member an admin already gave more keeps it.
UPDATE "users" SET "cap_tokens" = GREATEST("cap_tokens", 7470000) WHERE "plan" = 'pro';
UPDATE "users" SET "cap_tokens" = GREATEST("cap_tokens", 28940000) WHERE "plan" = 'ultra';
UPDATE "plan_configs" SET "cap_tokens" = GREATEST("cap_tokens", 7470000) WHERE "id" = 'pro';
UPDATE "plan_configs" SET "cap_tokens" = GREATEST("cap_tokens", 28940000) WHERE "id" = 'ultra';

-- Prisma emits scalar lists nullable, and a NULL passes a cardinality() CHECK
-- (cardinality(NULL) is NULL). Close that: the arrays are never NULL.
ALTER TABLE "interview_questions" ALTER COLUMN "checkpoints" SET NOT NULL;
ALTER TABLE "interview_questions" ALTER COLUMN "follow_ups" SET NOT NULL;
ALTER TABLE "practice_attempts" ALTER COLUMN "checkpoints_ticked" SET NOT NULL;
