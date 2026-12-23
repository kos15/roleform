import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { LESSONS, findLesson } from "@/lib/content/complexity/lessons";
import type { Lesson } from "@/lib/content/complexity/types";
import { growthLabel, growthName, type GrowthClass } from "@/lib/domain/complexity";
import { curveThrough } from "@/lib/domain/complexity-figures";
import type { GrowthPoint } from "@/lib/domain/trace";
import { JUDGED } from "@/lib/drill/judged";
import { measureJs } from "@/lib/drill/trace/measure";
import { requireFeaturePage } from "@/lib/services/features";
import { Check } from "./check";
import { Figure } from "./figure";

type Props = { params: Promise<{ lesson: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: findLesson((await params).lesson)?.title ?? "Complexity" };
}

/** The example is our own code, so it runs right here; once per server, since it never changes. */
const measured = new Map<string, GrowthPoint[]>();
function measure({ slug, example }: Lesson): GrowthPoint[] {
  let points = measured.get(slug);
  if (!points) {
    const cases = example.sizes.map((n) => ({ n, args: example.input(n) }));
    points = measureJs({ signature: example.signature, resultFrom: "return" }, example.code, cases).points;
    measured.set(slug, points);
  }
  return points;
}

/** The measured points, and the curve of their class drawn through them. */
function Chart({ title, points, cls }: { title: string; points: { n: number; y: number }[]; cls: GrowthClass }) {
  const right = Math.max(...points.map((p) => p.n));
  const left = Math.min(...points.map((p) => p.n));
  const curve = curveThrough(points, cls);
  const along = Array.from({ length: 41 }, (_, i) => left + (i * (right - left)) / 40);
  const top = Math.max(1, ...points.map((p) => p.y), ...along.map(curve)) * 1.1;
  const x = (n: number) => 14 + (n / right) * 320;
  const y = (v: number) => 150 - (v / top) * 120;
  return (
    <figure className="m-0 min-w-0">
      <figcaption className="fig-label">
        {title}, beside {growthLabel(cls)}
      </figcaption>
      <svg viewBox="0 0 360 180" className="fig-chart" role="img" aria-label={`${title} measured at ${points.length} sizes: ${points.map((p) => `n ${p.n} gives ${p.y}`).join(", ")}.`}>
        <path d="M14 20V150H346" className="fig-axis" />
        <polyline points={along.map((n) => `${x(n)},${y(curve(n))}`).join(" ")} className="fig-curve fig-curve-ref" />
        {points.map((p) => (
          <circle key={p.n} cx={x(p.n)} cy={y(p.y)} r="4.5" className="fig-dot" />
        ))}
        <text x="18" y="16">up to {Math.max(...points.map((p) => p.y)).toLocaleString("en-US")}</text>
        <text x="346" y="168" textAnchor="end">n = {right.toLocaleString("en-US")}</text>
        <text x="14" y="168">0</text>
      </svg>
    </figure>
  );
}

export default async function LessonPage({ params }: Props) {
  const lesson = findLesson((await params).lesson);
  if (!lesson) notFound();
  const { userId } = await auth();
  if (!userId) redirect("/");
  // F31: switched off site-wide → a plain 404.
  await requireFeaturePage("problems");

  const at = LESSONS.indexOf(lesson);
  const before = LESSONS[at - 1];
  const after = LESSONS[at + 1];
  const { example } = lesson;
  const points = measure(lesson);
  const related = JUDGED.filter((p) => p.growth.time === example.time).slice(0, 4);

  return (
    <article className="mx-auto max-w-[860px]">
      <Link href="/practice/complexity" className="inline-flex items-center gap-1.5 text-sm">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All lessons
      </Link>
      <header className="mb-8 mt-5">
        <p className="eyebrow mb-3">
          Lesson {at + 1} of {LESSONS.length}
        </p>
        <h1 className="mb-3">{lesson.title}</h1>
        <p className="text-[17px] text-[var(--color-text-muted)]">{lesson.blurb}</p>
      </header>

      <div className="mb-10 max-w-[65ch] space-y-4 text-base leading-[1.7]">
        {lesson.theory.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      <section className="card mb-6">
        <h2 className="mb-4 text-2xl">The example</h2>
        <ol className="lesson-code">
          {example.code.split("\n").map((line, i) => (
            <li key={i}>
              <span className="lesson-line" aria-hidden>
                {i + 1}
              </span>
              <code>{line}</code>
              <span className="lesson-note">{example.notes[i]}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="card mb-6">
        <h2 className="mb-2 text-2xl">What we measured</h2>
        <p className="mb-4">
          Time: <b>{growthLabel(example.time)}</b> ({growthName(example.time)}). Extra space: <b>{growthLabel(example.space)}</b> ({growthName(example.space)}).
        </p>
        <p className="mb-4 text-sm text-[var(--color-text-muted)]">
          We ran the code above and counted, on these inputs. Extra memory is counted in cells: one for each value or open call held, not counting the input.
        </p>
        <div className="table-scroll" tabIndex={0} role="group" aria-label="Measurements">
          <table className="table lesson-table">
            <thead>
              <tr>
                <th scope="col">n</th>
                <th scope="col">Steps</th>
                <th scope="col">Extra memory</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.n}>
                  <td>{p.n.toLocaleString("en-US")}</td>
                  <td>{p.steps.toLocaleString("en-US")}</td>
                  <td>{p.peak.toLocaleString("en-US")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Chart title="Steps" cls={example.time} points={points.map((p) => ({ n: p.n, y: p.steps }))} />
          <Chart title="Extra memory" cls={example.space} points={points.map((p) => ({ n: p.n, y: p.peak }))} />
        </div>
        <p className="fig-legend">
          <span>
            <i className="fig-key fig-key-dot" /> dots: measured
          </span>
          <span>
            <i className="fig-key fig-key-ref" /> dashed line: the curve of the class
          </span>
        </p>
      </section>

      <section className="card mb-6">
        <h2 className="mb-4 text-2xl">Try it</h2>
        <Figure id={lesson.figure} />
      </section>

      <section className="card mb-6">
        <h2 className="mb-4 text-2xl">Check yourself</h2>
        <Check key={lesson.slug} questions={lesson.check} />
      </section>

      {related.length > 0 ? (
        <section className="mb-8">
          <h2 className="mb-1 text-2xl">Practise this</h2>
          <p className="mb-3 text-sm text-[var(--color-text-muted)]">Problems whose answer of ours also grew like {growthLabel(example.time)}.</p>
          <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2">
            {related.map((p) => (
              <li key={p.slug}>
                <Link href={`/practice/${p.slug}`} className="card card-flat card-link block no-underline">
                  <span className="block font-medium">{p.title}</span>
                  <span className="text-sm text-[var(--color-text-muted)]">{p.topic}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <nav aria-label="Lessons" className="flex flex-wrap justify-between gap-3">
        {before ? (
          <Link href={`/practice/complexity/${before.slug}`} className="btn">
            <ArrowLeft aria-hidden /> {before.title}
          </Link>
        ) : (
          <span />
        )}
        {after ? (
          <Link href={`/practice/complexity/${after.slug}`} className="btn btn-primary">
            {after.title} <ArrowRight aria-hidden />
          </Link>
        ) : null}
      </nav>
    </article>
  );
}
