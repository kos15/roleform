import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getAnalysis, getAnswers, getBulletTexts, getQuestions } from "@/lib/db/queries/analysis";
import { EmptyState } from "@/components/ui";
import { LazyStage, type LazyStageCopy } from "@/components/lazy-stage";
import { lazyStageStateOf } from "@/lib/services/pipeline/background";
import { NextRoundStrip } from "@/components/next-round-strip";
import { PrepSwitch } from "./prep-switch";
import { QuestionList } from "./question-list";
import type { QuestionType } from "./types";

const PREP_COPY: LazyStageCopy = {
  pendingTitle: "Drawing your interview questions",
  pending:
    "The questions this posting invites are written the first time you open this tab. It fills in on its own.",
  failedTitle: "Prep didn't generate for this posting",
  failed:
    "Your résumés and match are unaffected. Trying again runs only this step — nothing that already finished is charged twice.",
  retryLabel: "Generate the questions",
};

/**
 * F7 — Tab 2: Prep.
 *
 * Every non-gap question carries evidence (N2), enforced by a database CHECK —
 * so `Pull from:` can never render empty. Gap questions coach honest
 * positioning and never script a claim the user can't make.
 *
 * F7.2 adds worked answers for the technical and system-design families, where
 * three points of scaffolding are genuinely not enough to rehearse against.
 * Which questions already HAVE one is server state, so it is resolved here and
 * handed down — the client component never has to guess whether a click will
 * cost a model call.
 */
export default async function PrepTab({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ focus?: string | string[] }>;
}) {
  const { id } = await params;
  // F29.1: a round reminder or "Prepare" link opens the family that fits the
  // round (?focus=system_design). Only a known tab key is honoured.
  const focusParam = (await searchParams).focus;
  const focus = typeof focusParam === "string" ? focusParam : undefined;
  const { userId } = await auth();
  if (!userId) redirect("/");

  // Same guard as the other two tabs: until the run is `ready` the layout draws
  // no header and no tab bar, so this page would be an orphan.
  const [analysis, questions] = await Promise.all([
    getAnalysis(userId, id),
    getQuestions(userId, id),
  ]);
  if (!analysis) redirect("/history");
  if (analysis.status !== "ready") redirect(`/analysis/${id}`);

  if (questions.length === 0) {
    // Drawn the first time this tab opens; the client component starts it.
    const state = lazyStageStateOf(analysis, "prep");
    if (state === "generated") {
      return (
        <EmptyState title="No questions for this posting">
          Your résumés and match are unaffected.
        </EmptyState>
      );
    }
    return <LazyStage analysisId={id} stage="prep" state={state} copy={PREP_COPY} />;
  }

  const bulletIds = [...new Set(questions.flatMap((q) => q.evidenceBulletIds))];
  const [bulletTexts, answers] = await Promise.all([
    getBulletTexts(userId, bulletIds),
    getAnswers(userId, id),
  ]);

  return (
    <>
      <PrepSwitch analysisId={id} current="questions" />
      <NextRoundStrip clerkUserId={userId} analysisId={id} />
      <QuestionList
        initialTab={focus}
        answeredIds={[...answers.keys()]}
        questions={questions.map((q) => ({
          id: q.id,
          type: q.type as QuestionType,
          text: q.text,
          likely: q.likely,
          whyTheyAsk: q.whyTheyAsk,
          frame: q.frame,
          evidence: q.evidenceBulletIds.map((bid) => bulletTexts.get(bid) ?? "").filter(Boolean),
        }))}
      />
    </>
  );
}
