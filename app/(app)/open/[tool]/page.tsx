import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { hasProfile } from "@/lib/db/queries/profile";
import { latestReadyAnalysisId } from "@/lib/db/queries/analysis";

const TOOLS = ["resumes", "prep", "rapid", "learning", "roadmap", "portfolio"];

/**
 * A signpost, not a screen. The landing page is cached for everyone, so its
 * buttons point here and the member's own destination is worked out on the way:
 * the tool on their newest finished analysis, or the page that starts one.
 */
export default async function OpenTool({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const { userId } = await auth();
  if (!userId) redirect("/");

  // A member who already imported a résumé is not here to import one again.
  if (tool === "start") redirect((await hasProfile(userId)) ? "/analyze" : "/onboarding");
  if (!TOOLS.includes(tool)) notFound();
  const latest = await latestReadyAnalysisId(userId);
  redirect(latest ? `/analysis/${latest}/${tool}` : "/analyze");
}
