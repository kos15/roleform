import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getProblemState } from "@/lib/db/queries/problems";
import { PROBLEMS, findProblem, problemCard } from "@/lib/drill/library";
import { requireFeaturePage } from "@/lib/services/features";
import { DesktopNote } from "../desktop-note";
import type { ProblemView } from "./types";
import { Workbench } from "./workbench";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: findProblem((await params).slug)?.title ?? "Practice" };
}

export default async function ProblemPage({ params }: Props) {
  const { slug } = await params;
  const problem = findProblem(slug);
  if (!problem) notFound();
  const { userId } = await auth();
  if (!userId) redirect("/");

  // F31: switched off site-wide → a plain 404.
  const [saved] = await Promise.all([getProblemState(userId, slug), requireFeaturePage("problems")]);

  // Named field by field: the problem also holds its answers, which stay here
  // until someone asks for them.
  const view: ProblemView = {
    card: problemCard(problem),
    statement: problem.statement,
    constraints: problem.constraints,
    examples: problem.examples,
    hints: problem.hints,
    starters: problem.starters,
    caseCount: problem.scripts.length,
    python: problem.python,
  };
  const at = PROBLEMS.indexOf(problem);
  const next = PROBLEMS[at + 1];

  return (
    <div className="workbench-frame">
      <DesktopNote className="mb-4 lg:hidden" />
      <Workbench
        key={slug}
        problem={view}
        saved={saved}
        next={next ? { slug: next.slug, title: next.title } : null}
      />
    </div>
  );
}
