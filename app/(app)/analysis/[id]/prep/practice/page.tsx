import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getAnalysis, getBulletTexts, getQuestions } from "@/lib/db/queries/analysis";
import { getPracticeState } from "@/lib/db/queries/practice";
import { checkGradeAllowance } from "@/lib/services/auth";
import { featureEnabled } from "@/lib/services/features";
import { PrepSwitch } from "../prep-switch";
import type { QuestionType } from "../types";
import { PracticeClient } from "./practice-client";
import type { GradingState } from "./types";

/** F34 — Practice: the overview and the timed Grill. Rating counts only (N16). */
export default async function PracticePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await auth();
  if (!userId) redirect("/");

  const [analysis, questions] = await Promise.all([getAnalysis(userId, id), getQuestions(userId, id)]);
  if (!analysis) redirect("/history");
  if (analysis.status !== "ready") redirect(`/analysis/${id}`);
  if (questions.length === 0) redirect(`/analysis/${id}/prep`);

  const bulletIds = [...new Set(questions.flatMap((q) => q.evidenceBulletIds))];
  const [state, bulletTexts, switchedOn] = await Promise.all([
    getPracticeState(userId, id),
    getBulletTexts(userId, bulletIds),
    featureEnabled("answer_grading"),
  ]);

  // JS-9: the wall is known from the cap before any call is made.
  let grading: GradingState = { kind: "off" };
  if (switchedOn) {
    const allowance = await checkGradeAllowance(userId);
    grading = allowance.ok
      ? { kind: "on" }
      : { kind: "refused", message: allowance.error.message, capWall: allowance.error.capWall ?? null };
  }

  return (
    <>
      <PrepSwitch analysisId={id} current="practice" />
      <PracticeClient
        analysisId={id}
        grading={grading}
        questions={questions.map((q) => ({
          id: q.id,
          type: q.type as QuestionType,
          text: q.text,
          likely: q.likely,
          whyTheyAsk: q.whyTheyAsk,
          frame: q.frame,
          evidence: q.evidenceBulletIds.map((bid) => bulletTexts.get(bid) ?? "").filter(Boolean),
          checkpoints: q.checkpoints,
          followUps: q.followUps,
          redFlag: q.redFlag,
          starred: state.notes.get(q.id)?.starred ?? false,
          notes: state.notes.get(q.id)?.notes ?? "",
        }))}
        attempts={state.attempts.map((a) => ({
          id: a.id,
          questionId: a.questionId,
          rating: a.rating,
          createdAt: a.createdAt.toISOString(),
        }))}
        recentGrades={state.recentGrades.map((g) => ({
          attemptId: g.attemptId,
          questionId: g.questionId,
          gradedAt: g.gradedAt.toISOString(),
          grade: g.grade,
        }))}
      />
    </>
  );
}
