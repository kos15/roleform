import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { PageIntro } from "@/components/page-intro";
import { getLibraryState } from "@/lib/db/queries/problems";
import { PROBLEMS, problemCard } from "@/lib/drill/library";
import { filterFromQuery } from "@/lib/domain/problems";
import { requireFeaturePage } from "@/lib/services/features";
import { DesktopNote } from "./desktop-note";
import { ProblemList } from "./problem-list";

export const metadata: Metadata = { title: "Practice" };

/**
 * F35 — the practice library. Curated coding problems, open to every plan and
 * tied to no analysis: nothing here calls a model.
 */
export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/");

  const [state, raw] = await Promise.all([
    getLibraryState(userId),
    searchParams,
    // F31: switched off site-wide → a plain 404.
    requireFeaturePage("problems"),
  ]);
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) for (const v of [value ?? []].flat()) query.append(key, v);

  return (
    <div>
      <PageIntro kicker="Practice" title="Solve it here before they ask you there">
        Data structures and the JavaScript that front-end interviews ask for. Write code, run the tests, keep your
        notes. Free on every plan.
      </PageIntro>
      <DesktopNote className="mb-6 max-w-[760px]" />
      <ProblemList cards={PROBLEMS.map(problemCard)} state={state} initialFilter={filterFromQuery(query)} />
    </div>
  );
}
