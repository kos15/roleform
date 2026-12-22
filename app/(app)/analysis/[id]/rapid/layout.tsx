import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getAnalysis } from "@/lib/db/queries/analysis";
import { SectionTitle } from "@/components/ui";
import { RapidNav } from "./rapid-nav";
import { requireFeaturePage } from "@/lib/services/features";

/**
 * F26 — Rapid prep. Four drills on the posting's own topics, one route each
 * so a mode is linkable and Back behaves:
 *
 *   /rapid        Revise — cards sized to the time you have
 *   /rapid/quiz   Rapid round — timed multiple choice, graded by the server
 *   /rapid/code   Code — a timed challenge with hints, solution and review
 *   /rapid/db     Databases — MySQL · PostgreSQL · MongoDB · Supabase drills, run in the browser (F26.4)
 *
 * Same guard as the other tabs: until the run is `ready` the parent layout
 * draws no tab bar, so this surface would be an orphan.
 */
export default async function RapidLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { userId } = await auth();
  if (!userId) redirect("/");
  // F31: switched off site-wide → a plain 404.
  const [analysis] = await Promise.all([getAnalysis(userId, id), requireFeaturePage("rapid")]);
  if (!analysis) redirect("/history");
  if (analysis.status !== "ready") redirect(`/analysis/${id}`);

  return (
    <section>
      <SectionTitle sub="Revise the posting's topics, test yourself against the clock, solve one under interview conditions, then practise queries on MySQL, PostgreSQL, MongoDB and Supabase.">
        Rapid prep
      </SectionTitle>
      <RapidNav analysisId={id} />
      <div className="mt-8">{children}</div>
    </section>
  );
}
