import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getAnalysis, getLazyStageRows } from "@/lib/db/queries/analysis";
import { getRoadmap } from "@/lib/db/queries/roadmap";
import { EmptyState } from "@/components/ui";
import { SectionPending } from "@/components/background-pending";
import { backgroundRunning } from "@/lib/services/pipeline/background";
import { stagesSettled } from "@/lib/domain/lazy-stages";
import { StageNotDrawn } from "@/components/stage-not-drawn";
import { Checklist } from "./checklist";
import { BuildButton } from "./build-button";
import { requireFeaturePage } from "@/lib/services/features";

/**
 * F21 — Roadmap. Compiled once, on demand, from rows the analysis already
 * holds. No tab here generates anything — building costs zero tokens
 * (N13), and ticking is the user's own record of working through it (N15).
 */
export default async function RoadmapTab({ params }: { params: Promise<{ id: string }> }) {
  // F31: switched off site-wide → a plain 404.
  await requireFeaturePage("roadmap");
  const { id } = await params;
  const { userId } = await auth();
  if (!userId) redirect("/");

  // Same guard as the other three tabs: until the run is `ready` there is no
  // header and no tab bar to stand under.
  const analysis = await getAnalysis(userId, id);
  if (!analysis) redirect("/history");
  if (analysis.status !== "ready") redirect(`/analysis/${id}`);

  const roadmap = await getRoadmap(userId, id);

  // Built from the questions and the learning steps, so not before they exist.
  if (!roadmap && backgroundRunning(analysis)) {
    return (
      <SectionPending title="Waiting on your questions and courses">
        The roadmap is assembled from Prep and Learning, which are being drawn now. This tab fills
        in on its own.
      </SectionPending>
    );
  }

  if (!roadmap && !stagesSettled(analysis, await getLazyStageRows(userId, id))) {
    return (
      <StageNotDrawn
        title="Open Interview prep and Learning first"
        links={[
          { href: `/analysis/${id}/prep`, label: "Interview prep" },
          { href: `/analysis/${id}/learning`, label: "Learning" },
        ]}
      >
        The roadmap is assembled from this posting’s questions and courses, and each is drawn the
        first time you open its tab.
      </StageNotDrawn>
    );
  }

  if (!roadmap) {
    return (
      <div className="max-w-xl" data-tour="roadmap">
        <EmptyState title="A checklist for this posting, not a list of courses">
          One button compiles the likely questions, the technical ones worth a full answer, every
          learning step your plan produced, and the basics — into one ordered checklist you tick
          through. Nothing here is generated; it is assembled from what this analysis already made.
        </EmptyState>
        <div className="mt-5">
          <BuildButton analysisId={id} />
        </div>
      </div>
    );
  }

  return (
    <div data-tour="roadmap">
      <Checklist items={roadmap.items} />
    </div>
  );
}
