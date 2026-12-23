"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { ErrorRegion } from "@/components/ui";
import type { ProblemRun } from "@/lib/domain/problems";

export interface Outcome {
  kind: "run" | "submit";
  run: ProblemRun;
}

export function ResultsPanel({
  outcome,
  failure,
  busy,
  sampleCount,
  caseCount,
  next,
}: {
  outcome: Outcome | null;
  failure: string | null;
  busy: string | null;
  sampleCount: number;
  caseCount: number;
  next: { slug: string; title: string } | null;
}) {
  const [tab, setTab] = useState<"tests" | "console">("tests");
  // New results are what someone just asked for, whichever tab was open.
  useEffect(() => setTab("tests"), [outcome, failure]);
  const lines = outcome ? consoleLines(outcome.run) : [];

  return (
    <section className="workbench-panel" data-panel="results" aria-label="Results">
      <div className="workbench-head">
        <div className="seg" role="group" aria-label="Results view">
          <button type="button" aria-pressed={tab === "tests"} onClick={() => setTab("tests")}>
            Tests
          </button>
          <button type="button" aria-pressed={tab === "console"} onClick={() => setTab("console")}>
            Console{lines.length > 0 ? <span className="seg-count">{lines.length}</span> : null}
          </button>
        </div>
      </div>
      <div className="workbench-body" aria-live="polite">
        {busy ? (
          <p className="text-sm text-[var(--color-text-muted)]">{busy}</p>
        ) : failure ? (
          <ErrorRegion title="That didn't go through">{failure}</ErrorRegion>
        ) : tab === "console" ? (
          <Console lines={lines} />
        ) : outcome ? (
          <Tests outcome={outcome} next={next} />
        ) : (
          <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
            <strong className="font-semibold text-[var(--color-text)]">Run</strong> tries the first {sampleCount} tests.{" "}
            <strong className="font-semibold text-[var(--color-text)]">Submit</strong> runs all {caseCount} and keeps the result.
          </p>
        )}
      </div>
    </section>
  );
}

function Tests({ outcome: { kind, run }, next }: { outcome: Outcome; next: { slug: string; title: string } | null }) {
  if (run.error) {
    return (
      <ErrorRegion title="The tests didn't run to the end">
        <span className="block whitespace-pre-wrap break-words">{run.error}</span>
      </ErrorRegion>
    );
  }
  const all = run.passed === run.total;
  const Icon = all ? CheckCircle2 : XCircle;
  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 font-bold">
        <Icon className={`lucide h-5 w-5 flex-none ${all ? "text-[var(--color-accent-600)]" : ""}`} aria-hidden />
        {all && kind === "submit" ? "Solved. " : ""}
        {run.passed} of {run.total} tests passed
      </p>
      {all && kind === "run" ? <p className="text-sm text-[var(--color-text-muted)]">Submit to run the rest.</p> : null}
      {all && kind === "submit" && next ? (
        <Link href={`/practice/${next.slug}`} className="btn btn-secondary btn-sm">
          Next: {next.title} <ArrowRight className="lucide h-4 w-4" />
        </Link>
      ) : null}
      <ul className="space-y-2">
        {run.results.map((r, i) => (
          <li key={i}>
            <details open={!r.passed} className="rounded-[var(--radius-sm)] border border-[var(--color-line)]">
              <summary className="flex min-h-10 cursor-pointer items-center gap-2 px-3 py-2 text-sm font-semibold">
                {r.passed ? (
                  <CheckCircle2 className="lucide h-4 w-4 flex-none text-[var(--color-accent-600)]" aria-hidden />
                ) : (
                  <XCircle className="lucide h-4 w-4 flex-none" aria-hidden />
                )}
                <span className="min-w-0 flex-1">{r.name}</span>
                <span className="text-xs font-medium text-[var(--color-text-muted)]">{r.passed ? "Passed" : "Failed"}</span>
              </summary>
              <dl className="space-y-2 border-t border-[var(--color-line)] px-3 py-2.5">
                {([["Test", r.input], ["Expected", r.expected], ["Got", r.actual]] as const).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-[var(--color-text-muted)]">{label}</dt>
                    <dd className="whitespace-pre-wrap break-words font-mono text-[13px]">{value}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}

function consoleLines(run: ProblemRun): { from: string | null; text: string }[] {
  return [
    ...run.logs.map((text) => ({ from: null, text })),
    ...run.results.flatMap((r) => r.logs.map((text) => ({ from: r.name, text }))),
  ];
}

function Console({ lines }: { lines: { from: string | null; text: string }[] }) {
  if (lines.length === 0) {
    return <p className="text-sm text-[var(--color-text-muted)]">Nothing printed. Anything you log shows up here after a run.</p>;
  }
  return (
    <ol className="space-y-1.5 font-mono text-[13px]">
      {lines.map((l, i) => (
        <li key={i} className="whitespace-pre-wrap break-words">
          {l.from && l.from !== lines[i - 1]?.from ? (
            <span className="block font-sans text-xs text-[var(--color-text-muted)]">{l.from}</span>
          ) : null}
          {l.text}
        </li>
      ))}
    </ol>
  );
}
