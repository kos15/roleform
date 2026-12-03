import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getAnalysis, getQuestions } from "@/lib/db/queries/analysis";
import { getPracticeState } from "@/lib/db/queries/practice";
import { PracticeOverview } from "./practice-overview";

/** F34 — Practice overview. Rating counts only (N16); the Grill arrives in the next task. */
export default async function PracticePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await auth();
  if (!userId) redirect("/");

  const [analysis, questions] = await Promise.all([getAnalysis(userId, id), getQuestions(userId, id)]);
  if (!analysis) redirect("/history");
  if (analysis.status !== "ready") redirect(`/analysis/${id}`);
  if (questions.length === 0) redirect(`/analysis/${id}/prep`);

  const state = await getPracticeState(userId, id);

  return (
    <PracticeOverview
      questions={questions.map((q) => ({ id: q.id, type: q.type as never, text: q.text }))}
      attempts={state.attempts.map((a) => ({
        id: a.id,
        questionId: a.questionId,
        rating: a.rating,
        createdAt: a.createdAt.toISOString(),
      }))}
      timeZone="UTC"
      now={new Date()}
    />
  );
}
