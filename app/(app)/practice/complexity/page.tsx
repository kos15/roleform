import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ArrowLeft } from "lucide-react";
import { PageIntro } from "@/components/page-intro";
import { LESSONS } from "@/lib/content/complexity/lessons";
import { growthLabel } from "@/lib/domain/complexity";
import { requireFeaturePage } from "@/lib/services/features";

export const metadata: Metadata = { title: "Time and space complexity" };

/** F36 — the lessons, in the order they build on each other. Nothing about who has read what is stored. */
export default async function ComplexityPage() {
  const { userId } = await auth();
  if (!userId) redirect("/");
  // F31: switched off site-wide → a plain 404.
  await requireFeaturePage("problems");

  return (
    <div className="mx-auto max-w-[860px]">
      <Link href="/practice" className="mb-5 inline-flex items-center gap-1.5 text-sm">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Practice
      </Link>
      <PageIntro kicker="Practice" title="Time and space complexity">
        How the work and the memory your code needs grow with its input. Start at the top: each lesson builds on the one before.
      </PageIntro>
      <ol className="m-0 grid list-none gap-3 p-0">
        {LESSONS.map((lesson, i) => (
          <li key={lesson.slug}>
            <Link href={`/practice/complexity/${lesson.slug}`} className="card card-flat card-link flex items-center gap-4 no-underline">
              <span className="display w-8 flex-none text-2xl text-[var(--color-accent-600)]">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{lesson.title}</span>
                <span className="block text-sm text-[var(--color-text-muted)]">{lesson.blurb}</span>
              </span>
              <span className="tag flex-none">
                {lesson.slug === "space" ? `${growthLabel(lesson.example.space)} space` : `${growthLabel(lesson.example.time)} time`}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
