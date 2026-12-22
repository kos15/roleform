"use server";

import { db } from "@/lib/db";
import { requireUser } from "@/lib/services/auth";
import { requireFeature } from "@/lib/services/features";
import { LIMITS, rateLimit } from "@/lib/services/rate-limit";
import { findProblem, sampleOf, type Problem } from "@/lib/drill/library";
import { runScripts } from "@/lib/drill/problem-runner";
import type { CodeLanguage } from "@/lib/domain/drill";
import {
  ProblemProgressInput,
  RunProblemInput,
  SubmitProblemInput,
  type ProblemRun,
  type SubmissionView,
} from "@/lib/domain/problems";
import { appError, err, ok, type Result } from "@/lib/domain/types";

/**
 * F35 — the practice library. Run, submit, bookmark, note, read the answer.
 *
 * No action here calls a model, so none has a cap (N22): the library is free
 * on every plan, with a burst limit because running code costs CPU. Refusals
 * name the rule and never repeat the code (N7).
 */

const NO_PROBLEM = appError("not_found", "We couldn't find that problem.");
const BAD_CODE = appError("invalid_input", "Write some code first, and keep it under 12,000 characters.");

/** The switch, then the session: the order every action here opens with. */
async function member(): Promise<Result<string>> {
  const on = await requireFeature("problems");
  return on.ok ? requireUser() : on;
}

function burst(clerkUserId: string): Result<null> {
  const r = rateLimit(`problem-run:${clerkUserId}`, LIMITS.problemRun.limit, LIMITS.problemRun.windowSeconds);
  return r.allowed ? ok(null) : err(appError("invalid_input", `That's a lot of runs. Try again in ${r.retryAfterSeconds}s.`));
}

/** The first few cases, JavaScript only. Nothing is recorded. */
export async function runProblem(input: unknown): Promise<Result<ProblemRun>> {
  const user = await member();
  if (!user.ok) return user;
  const parsed = RunProblemInput.safeParse(input);
  if (!parsed.success) return err(BAD_CODE);
  const problem = findProblem(parsed.data.slug);
  if (!problem) return err(NO_PROBLEM);
  const limited = burst(user.value);
  if (!limited.ok) return limited;
  return ok(await runScripts(parsed.data.code, sampleOf(problem.scripts)));
}

/** Every case, recorded. `run` is null for Python, whose results the browser already has. */
export async function submitProblem(input: unknown): Promise<Result<{ run: ProblemRun | null; submission: SubmissionView }>> {
  const user = await member();
  if (!user.ok) return user;
  const parsed = SubmitProblemInput.safeParse(input);
  if (!parsed.success) return err(BAD_CODE);
  const { slug, language, code, secondsUsed = null, browserRun } = parsed.data;
  const problem = findProblem(slug);
  if (!problem) return err(NO_PROBLEM);
  const limited = burst(user.value);
  if (!limited.ok) return limited;

  let run: ProblemRun | null = null;
  let counts: { passed: number; total: number };
  if (language === "javascript") {
    run = await runScripts(code, problem.scripts);
    counts = { passed: run.passed, total: run.total };
  } else {
    if (!problem.python || browserRun?.total !== problem.python.cases.length) {
      return err(appError("invalid_input", "The Python tests didn't finish, so there is nothing to record. Run them again."));
    }
    counts = browserRun;
  }

  const row = await db.problemSubmission.create({
    data: { clerkUserId: user.value, slug, language, code, ...counts, secondsUsed },
    select: { id: true, createdAt: true },
  });
  return ok({
    run,
    submission: { id: row.id, language, code, ...counts, secondsUsed, createdAt: row.createdAt.toISOString() },
  });
}

export async function setProblemProgress(input: unknown): Promise<Result<null>> {
  const user = await member();
  if (!user.ok) return user;
  const parsed = ProblemProgressInput.safeParse(input);
  if (!parsed.success) return err(appError("invalid_input", "Keep the note under 4,000 characters."));
  const { slug, bookmarked, notes } = parsed.data;
  if (!findProblem(slug)) return err(NO_PROBLEM);

  const change = { ...(bookmarked !== undefined ? { bookmarked } : {}), ...(notes !== undefined ? { notes } : {}) };
  await db.problemProgress.upsert({
    where: { clerkUserId_slug: { clerkUserId: user.value, slug } },
    create: { clerkUserId: user.value, slug, ...change },
    update: change,
  });
  return ok(null);
}

export interface ProblemSolutionView extends Pick<Problem, "approach" | "optimalTime" | "optimalSpace"> {
  code: Partial<Record<CodeLanguage, string>>;
}

/** Asked for on its own, so an answer is never sitting in the page's source. */
export async function openProblemSolution(slug: string): Promise<Result<ProblemSolutionView>> {
  const user = await member();
  if (!user.ok) return user;
  const problem = findProblem(slug);
  if (!problem) return err(NO_PROBLEM);
  const { approach, optimalTime, optimalSpace, solutions } = problem;
  return ok({ approach, optimalTime, optimalSpace, code: solutions });
}
