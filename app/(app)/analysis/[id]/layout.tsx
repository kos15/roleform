import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getAnalysis, getCoverage, getRequirements, getTabCounts } from "@/lib/db/queries/analysis";
import { getStudyTabCount } from "@/lib/db/queries/study";
import { backgroundRunning } from "@/lib/services/pipeline/background";
import { BackgroundRefresh } from "@/components/background-pending";
import { SectionNav } from "./section-nav";
import { AnalysisJourney } from "./analysis-journey";
import { sectionCountLabels } from "@/lib/domain/analysis-nav";
import { coverageBuckets } from "@/lib/domain/coverage";
import { featureStates } from "@/lib/services/features";
import { promoBanners } from "@/lib/services/promo/server";
import { PromoMarquee } from "@/components/promo-marquee";
import { ContextRail } from "./context-rail";

/**
 * F4 — the section nav, with the score always beside its buckets (N4).
 *
 * This layout wraps every section, so the sidebar carries the score and its
 * three buckets everywhere; the score is never rendered without them. The full
 * results header renders at the top of Résumés only.
 */
export default async function AnalysisLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { userId } = await auth();
  if (!userId) redirect("/");

  // Issued together, not chained. The database is in one region and these are
  // sequential round trips otherwise — the requirement and coverage reads are
  // already scoped by user and analysis, so speculating on them costs a wasted
  // query on the parsing path and saves a full round trip on every other one.
  const [analysis, requirements, coverage, tabCounts, study, features] = await Promise.all([
    getAnalysis(userId, id),
    getRequirements(userId, id),
    getCoverage(userId, id),
    getTabCounts(userId, id),
    getStudyTabCount(userId, id),
    featureStates(),
    // <PromoMarquee> below asks again; the read is shared, so it doesn't wait.
    promoBanners(),
  ]);
  // F31: a switched-off surface loses its tab as well as its page.
  const hidden = [
    !features.portfolio && "portfolio",
    !features.study && "schedule",
    !features.roadmap && "roadmap",
    !features.rapid && "rapid",
    !features.rounds && "rounds",
  ].filter((slug): slug is string => Boolean(slug));
  const counts = { ...tabCounts, study };
  if (!analysis) redirect("/history");
  if (analysis.status !== "ready") return <>{children}</>;

  const b = coverageBuckets(requirements, coverage);
  // Prep and Learning still landing behind the résumés: one poller for the
  // whole analysis, and the sections that wait on them say so.
  const generating = backgroundRunning(analysis);
  const labels = sectionCountLabels(counts, generating);

  return (
    <div className="analysis-frame">
      <PromoMarquee />
      {generating ? <BackgroundRefresh /> : null}
      <div className="analysis-shell">
        <SectionNav
          analysisId={id}
          title={analysis.title ?? "This role"}
          labels={labels}
          hidden={hidden}
          coverage={{
            score: Number(analysis.score ?? 0),
            evidenced: b.evidenced.length,
            partial: b.partial.length,
            absent: b.absent.length,
          }}
        />
        <div className="min-w-0 pt-[clamp(1.5rem,3vw,0rem)] lg:pt-0">
          {children}
          {/* The path through the analysis: "Up next" at the foot of every section. */}
          <AnalysisJourney analysisId={id} labels={labels} hidden={hidden} />
        </div>
        {/* The context rail: a third column at 1440px+, streamed so it never
            holds up the section itself. Rows only — no model call (N12/N13). */}
        <Suspense fallback={null}>
          <ContextRail
            clerkUserId={userId}
            analysisId={id}
            on={{ roadmap: features.roadmap, rounds: features.rounds, rapid: features.rapid }}
          />
        </Suspense>
      </div>
    </div>
  );
}
