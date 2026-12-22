-- AlterEnum
ALTER TYPE "feature_key" ADD VALUE 'problems';

-- CreateTable
CREATE TABLE "problem_progress" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clerk_user_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "bookmarked" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "problem_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "problem_submissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clerk_user_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "language" "code_language" NOT NULL,
    "code" TEXT NOT NULL,
    "passed" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "seconds_used" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "problem_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "problem_progress_user_slug" ON "problem_progress"("clerk_user_id", "slug");

-- CreateIndex
CREATE INDEX "problem_submissions_user_slug_idx" ON "problem_submissions"("clerk_user_id", "slug", "created_at");

-- CreateIndex
CREATE INDEX "problem_submissions_user_created_idx" ON "problem_submissions"("clerk_user_id", "created_at");

-- F35 practice library: hand-added CHECKs (CLAUDE.md §13). Bounds mirror
-- lib/domain/problems.ts and MAX_CODE_CHARS in lib/domain/drill.ts.
ALTER TABLE "problem_progress" ADD CONSTRAINT "problem_progress_slug" CHECK ("slug" ~ '^[a-z0-9-]{1,80}$');
ALTER TABLE "problem_progress" ADD CONSTRAINT "problem_progress_notes_len" CHECK (char_length("notes") <= 4000);
ALTER TABLE "problem_submissions" ADD CONSTRAINT "problem_submissions_slug" CHECK ("slug" ~ '^[a-z0-9-]{1,80}$');
-- Only languages that are executed: a stored pass always means tests ran.
ALTER TABLE "problem_submissions" ADD CONSTRAINT "problem_submissions_language" CHECK ("language" IN ('javascript', 'python'));
ALTER TABLE "problem_submissions" ADD CONSTRAINT "problem_submissions_code_len" CHECK (char_length("code") BETWEEN 1 AND 12000);
ALTER TABLE "problem_submissions" ADD CONSTRAINT "problem_submissions_counts" CHECK ("total" BETWEEN 1 AND 50 AND "passed" BETWEEN 0 AND "total");
ALTER TABLE "problem_submissions" ADD CONSTRAINT "problem_submissions_seconds" CHECK ("seconds_used" IS NULL OR "seconds_used" BETWEEN 0 AND 86400);
