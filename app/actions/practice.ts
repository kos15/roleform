"use server";

import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { checkGradeAllowance, checkTokenAllowance, requireUser } from "@/lib/services/auth";
import { requireFeature } from "@/lib/services/features";
import { rateLimit, LIMITS } from "@/lib/services/rate-limit";
import { gradeAnswer } from "@/lib/ai/services/grade";
import { parseStoredGrade, type StoredGrade } from "@/lib/ai/schemas/answer-grade";
import { getAnalysis, getQuestion } from "@/lib/db/queries/analysis";
import { getBullets, getProfile, toDomainBullets } from "@/lib/db/queries/profile";
import { GradeAttemptInput, QuestionPracticeInput, SaveAttemptInput } from "@/lib/domain/practice";
import { appError, err, ok, type Result } from "@/lib/domain/types";

/**
 * Interview practice writes (F34).
 *
 * `saveAttempt` and `setQuestionPractice` write the member's own facts and
 * make no model call. `gradeAttempt` is the one paid call; its refusals and
 * errors never carry the typed answer (N7). `analysisId` always comes from the
 * server-read question row, never from the client.
 */

const NOT_FOUND_QUESTION = "We couldn't find that question.";

export async function saveAttempt(input: unknown): Promise<Result<{ attemptId: string }>> {
  const user = await requireUser();
  if (!user.ok) return user;

  const parsed = SaveAttemptInput.safeParse(input);
  if (!parsed.success) return err(appError("invalid_input", "That rating didn't look right."));
  const { questionId, attemptId, rating, checkpointsTicked, secondsUsed } = parsed.data;

  const question = await getQuestion(user.value, questionId);
  if (!question) return err(appError("not_found", NOT_FOUND_QUESTION));

  if (attemptId) {
    const res = await db.practiceAttempt.updateMany({
      where: { id: attemptId, clerkUserId: user.value, questionId },
      data: {
        ...(rating !== undefined ? { rating } : {}),
        ...(checkpointsTicked !== undefined ? { checkpointsTicked } : {}),
        ...(secondsUsed !== undefined ? { secondsUsed } : {}),
      },
    });
    if (res.count === 0) return err(appError("not_found", "We couldn't find that attempt."));
    return ok({ attemptId });
  }

  const row = await db.practiceAttempt.create({
    data: {
      clerkUserId: user.value,
      analysisId: question.analysisId,
      questionId,
      rating,
      checkpointsTicked: checkpointsTicked ?? [],
      secondsUsed: secondsUsed ?? null,
    },
    select: { id: true },
  });
  return ok({ attemptId: row.id });
}

export async function setQuestionPractice(input: unknown): Promise<Result<null>> {
  const user = await requireUser();
  if (!user.ok) return user;

  const parsed = QuestionPracticeInput.safeParse(input);
  if (!parsed.success) return err(appError("invalid_input", "That note didn't look right."));
  const { questionId, starred, notes } = parsed.data;

  const question = await getQuestion(user.value, questionId);
  if (!question) return err(appError("not_found", NOT_FOUND_QUESTION));

  await db.questionPractice.upsert({
    where: { questionId },
    create: {
      clerkUserId: user.value,
      analysisId: question.analysisId,
      questionId,
      starred: starred ?? false,
      notes: notes ?? "",
    },
    update: {
      ...(starred !== undefined ? { starred } : {}),
      ...(notes !== undefined ? { notes } : {}),
    },
  });
  return ok(null);
}

export async function gradeAttempt(
  input: unknown,
): Promise<Result<{ attemptId: string; grade: StoredGrade }>> {
  const user = await requireUser();
  if (!user.ok) return user;

  // The messages name the rule, never the text (N7).
  const parsed = GradeAttemptInput.safeParse(input);
  if (!parsed.success) {
    const tooLong = parsed.error.issues.some((i) => i.code === "too_big" && i.path[0] === "answerText");
    return err(
      appError(
        "invalid_input",
        tooLong
          ? "Keep it under 4,000 characters."
          : "Write at least 50 characters — the answer as you'd say it in the room.",
      ),
    );
  }
  const { questionId, attemptId, answerText } = parsed.data;

  const question = await getQuestion(user.value, questionId);
  if (!question) return err(appError("not_found", NOT_FOUND_QUESTION));

  // An attempt already graded is read back for free: the stored grade wins.
  if (attemptId) {
    const existing = await db.practiceAttempt.findFirst({
      where: { id: attemptId, clerkUserId: user.value, questionId },
      select: { gradedAt: true, grade: true },
    });
    if (!existing) return err(appError("not_found", "We couldn't find that attempt."));
    if (existing.gradedAt) {
      const stored = parseStoredGrade(existing.grade);
      if (!stored) return err(appError("schema_invalid", "That grade is no longer readable."));
      return ok({ attemptId, grade: stored });
    }
  }

  const enabled = await requireFeature("answer_grading");
  if (!enabled.ok) return enabled;

  const limited = rateLimit(`grade:${user.value}`, LIMITS.grade.limit, LIMITS.grade.windowSeconds);
  if (!limited.allowed) {
    return err(
      appError("invalid_input", `That's a lot of grades at once. Try again in ${limited.retryAfterSeconds}s.`),
    );
  }

  // The grades cap first, then the fair-use ceiling (F15, F19).
  const allowance = await checkGradeAllowance(user.value);
  if (!allowance.ok) return allowance;
  const tokens = await checkTokenAllowance(user.value, "grade");
  if (!tokens.ok) return tokens;

  const [analysis, profile] = await Promise.all([
    getAnalysis(user.value, question.analysisId),
    getProfile(user.value),
  ]);
  if (!analysis || !profile) {
    return err(appError("not_found", "We couldn't find the analysis this question belongs to."));
  }

  const bullets = toDomainBullets(await getBullets(user.value, profile.id));
  const cited = new Set(question.evidenceBulletIds);
  const requirement = question.sourceRequirementId
    ? await db.jdRequirement.findFirst({
        where: { clerkUserId: user.value, id: question.sourceRequirementId },
        select: { text: true },
      })
    : null;

  const graded = await gradeAnswer({
    clerkUserId: user.value,
    analysisId: question.analysisId,
    jobTitle: analysis.title ?? "this role",
    company: analysis.company ?? "",
    seniority: analysis.seniority,
    question: {
      type: question.type,
      text: question.text,
      whyTheyAsk: question.whyTheyAsk,
      frame: question.frame,
      checkpoints: question.checkpoints,
      redFlag: question.redFlag,
    },
    evidenceBullets: bullets.filter((b) => cited.has(b.id)),
    otherBullets: bullets.filter((b) => !cited.has(b.id)),
    requirementText: requirement?.text ?? null,
    answerText,
  });
  // A failed grade writes nothing and returns the error as is.
  if (!graded.ok) return graded;

  const { grade, aiRunId } = graded.value;
  const json = grade as unknown as Prisma.InputJsonValue;

  if (attemptId) {
    const res = await db.practiceAttempt.updateMany({
      where: { id: attemptId, clerkUserId: user.value, gradedAt: null },
      data: { answerText, grade: json, gradedAt: new Date(), aiRunId },
    });
    if (res.count === 0) {
      // Lost the race to another tab: the stored grade wins, ours is discarded.
      const stored = await db.practiceAttempt.findFirst({
        where: { id: attemptId, clerkUserId: user.value, questionId },
        select: { gradedAt: true, grade: true },
      });
      const parsedStored = stored?.gradedAt ? parseStoredGrade(stored.grade) : null;
      if (!parsedStored) return err(appError("not_found", "We couldn't find that attempt."));
      return ok({ attemptId, grade: parsedStored });
    }
    return ok({ attemptId, grade });
  }

  const row = await db.practiceAttempt.create({
    data: {
      clerkUserId: user.value,
      analysisId: question.analysisId,
      questionId,
      answerText,
      grade: json,
      gradedAt: new Date(),
      aiRunId,
    },
    select: { id: true },
  });
  return ok({ attemptId: row.id, grade });
}
