import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import {
  getAnalysis,
  getBulletTexts,
  getCoverage,
  getDrafts,
  getProfileById,
  getRequirements,
} from "@/lib/db/queries/analysis";
import { unlistedSkills } from "@/lib/domain/skill-consent";
import { backgroundRunning } from "@/lib/services/pipeline/background";
import { readStageState } from "@/lib/services/pipeline/stages";
import type { StoredResume } from "@/lib/ai/schemas/resume-json";
import { templateById } from "@/lib/render/templates";
import { AtsBadge, Card, EmptyState, Tag } from "@/components/ui";
import { TemplateThumb } from "@/components/template-thumb";
import { PortfolioPromo } from "@/components/portfolio-promo";
import { db } from "@/lib/db";
import { ResultsHeader } from "../results-header";
import { DownloadAll } from "./download-all";
import { SkillConsent } from "./skill-consent";
import { featureEnabled } from "@/lib/services/features";

/**
 * F5 — Tab 1: "N drafts, same evidence".
 *
 * The heading counts the drafts that exist rather than naming a number. How
 * many render is `capResumes` per member (F15, 0–11), so "six" was wrong for
 * everyone the moment the catalog grew past it.
 *
 * The ATS badge on each card is computed (N5). A creative template reads Low
 * here and that is correct — the badge is how we ship them honestly.
 */
export default async function ResumesTab({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await auth();
  if (!userId) redirect("/");

  // A section of a run that isn't finished renders without the section nav —
  // the layout only draws it for a `ready` analysis — which left a page with
  // no score, no nav and no way back. The run's own screen is the right place
  // to be until there is something to navigate between.
  const [analysis, drafts, portfolio, requirements, coverage, portfolioOn] = await Promise.all([
    getAnalysis(userId, id),
    getDrafts(userId, id),
    db.portfolioSite.findUnique({ where: { clerkUserId: userId }, select: { status: true } }),
    getRequirements(userId, id),
    getCoverage(userId, id),
    featureEnabled("portfolio"),
  ]);
  if (!analysis) redirect("/history");
  if (analysis.status !== "ready") redirect(`/analysis/${id}`);

  // F4: the full results header — the score beside its three buckets (N4) —
  // leads Résumés only; every other section carries the sidebar's summary.
  const evidenceIds = [...new Set(coverage.flatMap((c) => c.evidenceBulletIds))];
  const [bulletTexts, profile] = await Promise.all([
    getBulletTexts(userId, evidenceIds),
    getProfileById(userId, analysis.profileId),
  ]);
  // G4: what stage ① actually did to the posting before it was ever read —
  // truncated for length, or a requirement excluded under IN-6 — surfaced
  // once, plainly, rather than left in a column nothing renders.
  const stageState = readStageState(analysis.stageState);
  const header = (
    <>
      <ResultsHeader
        analysis={{
          jdSource: analysis.jdSource,
          jdFilename: analysis.jdFilename,
          company: analysis.company,
          title: analysis.title,
          location: analysis.location,
          seniority: analysis.seniority,
          employmentType: analysis.employmentType,
          score: Number(analysis.score ?? 0),
          scoreVerdict: analysis.scoreVerdict ?? "",
          scoreNote: analysis.scoreNote ?? "",
          truncated: stageState.truncated,
          protectedNotice: stageState.protectedNotice,
          // F22 §3.5 — this run started as "Analyse" on a saved listing.
          fromSavedJob: analysis.listingId !== null,
        }}
        requirements={requirements}
        coverage={coverage}
        bulletTexts={Object.fromEntries(bulletTexts)}
      />
      <div className="mb-[clamp(1.75rem,3vw,2.5rem)] mt-[clamp(2.75rem,5vw,4rem)] h-px bg-[var(--color-line)]" />
    </>
  );

  if (drafts.length === 0) {
    return (
      <>
        {header}
        <EmptyState title="The drafts didn't generate">
          Your match and the other sections are unaffected. A failure on one surface never takes
          the rest of the analysis with it.
        </EmptyState>
      </>
    );
  }

  const summary = drafts[0].changes[0] ?? "";

  // Skills the posting names that the profile never listed (lib/domain/
  // skill-consent.ts). Offered for the member to confirm; never added unasked.
  // Hidden while Prep and Learning are still writing, since a rebuild then
  // would race them for the same run.
  const resume = profile?.resumeJson as unknown as StoredResume | undefined;
  const unlisted =
    resume && !backgroundRunning(analysis)
      ? unlistedSkills(requirements, coverage, [
          ...resume.skills.map((s) => s.name),
          ...resume.skills.flatMap((s) => s.keywords),
        ])
      : [];

  return (
    <section>
      {header}
      {/* The portfolio leads the tab: it is built from the same evidence as the
          drafts below, and it is the one thing here a member makes once. */}
      {portfolioOn ? (
        <PortfolioPromo analysisId={id} used={portfolio?.status === "ready"} />
      ) : null}

      <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-[720px]">
          <h2 className="mb-2.5">
            {drafts.length} draft{drafts.length === 1 ? "" : "s"}, same evidence
          </h2>
          {summary ? (
            <p className="more-copy text-base leading-relaxed text-[var(--color-text-muted)]">{summary}</p>
          ) : null}
        </div>
        <DownloadAll analysisId={id} />
      </div>

      {unlisted.length > 0 ? <SkillConsent analysisId={id} skills={unlisted} /> : null}

      <div
        data-tour="shelf"
        className="grid grid-cols-2 gap-3 sm:gap-5 sm:[grid-template-columns:repeat(auto-fill,minmax(min(238px,100%),1fr))]"
      >
        {drafts.map((draft) => {
          const template = templateById(draft.templateId);
          if (!template) return null;
          return (
            <Link
              key={draft.id}
              href={`/analysis/${id}/preview/${draft.templateId}`}
              className="no-underline"
            >
              <Card className="card-link flex h-full flex-col gap-2.5 px-2.5 pb-3.5 pt-2.5 sm:gap-3.5 sm:px-3.5 sm:pb-[18px] sm:pt-3.5">
                <TemplateThumb template={template} />
                <div className="px-1.5">
                  <h3 className="mb-1.5 text-[15px] sm:text-[19px]">{template.name}</h3>
                  <p className="more-copy text-sm leading-normal text-[var(--color-text-muted)]">{template.blurb}</p>
                </div>
                <div className="mt-auto flex flex-wrap gap-1.5 px-1.5">
                  <Tag tone="muted">{draft.pageCount} page{draft.pageCount === 1 ? "" : "s"}</Tag>
                  <Tag tone="outline" className="border-[var(--color-line-strong)] capitalize">
                    {template.kind}
                  </Tag>
                  <AtsBadge rating={draft.atsRating} />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

    </section>
  );
}
