"use client";

import { useState, useTransition } from "react";
import { Lightbulb } from "lucide-react";
import { openProblemSolution, setProblemProgress, type ProblemSolutionView } from "@/app/actions/problems";
import { Prose } from "@/app/(app)/analysis/[id]/rapid/shared";
import { Button, ErrorRegion, Tag } from "@/components/ui";
import { CODE_LANGUAGES, LANGUAGE_LABEL } from "@/lib/domain/drill";
import { MAX_NOTES_CHARS, TRACK_LABEL, type ProblemLanguage, type SubmissionView } from "@/lib/domain/problems";
import { formatClock } from "@/lib/domain/practice";
import type { ProblemView } from "./types";

const TABS = ["Problem", "Solution", "Submissions", "Notes"] as const;
type Tab = (typeof TABS)[number];
const OFFLINE = "We couldn't reach Roleform. Check your connection and try again.";

export function ProblemPanel({
  problem,
  language,
  submissions,
  initialNotes,
  busy,
  onLoad,
}: {
  problem: ProblemView;
  /** The editor's language: the solution opens in it. */
  language: ProblemLanguage;
  /** While code runs, nothing may change the editor's language. */
  busy: boolean;
  submissions: SubmissionView[];
  initialNotes: string;
  onLoad: (s: SubmissionView) => void;
}) {
  const [tab, setTab] = useState<Tab>("Problem");
  // Held here, so a hint, an open answer or an unsaved note survives a tab change.
  const [hintsShown, setHintsShown] = useState(0);
  const [solution, setSolution] = useState<ProblemSolutionView | null>(null);
  const [notes, setNotes] = useState({ text: initialNotes, saved: initialNotes });

  return (
    <section className="workbench-panel" data-panel="problem" aria-label="Problem">
      <div className="workbench-head">
        <div className="seg max-w-full overflow-x-auto" role="group" aria-label="Problem view">
          {TABS.map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="workbench-body">
        {tab === "Problem" ? <Statement problem={problem} hintsShown={hintsShown} onHint={() => setHintsShown((n) => n + 1)} /> : null}
        {tab === "Solution" ? <Solution slug={problem.card.slug} current={language} solution={solution} onOpen={setSolution} /> : null}
        {tab === "Submissions" ? <Submissions submissions={submissions} busy={busy} onLoad={onLoad} /> : null}
        {tab === "Notes" ? <Notes slug={problem.card.slug} notes={notes} onChange={setNotes} /> : null}
      </div>
    </section>
  );
}

function Statement({ problem, hintsShown, onHint }: { problem: ProblemView; hintsShown: number; onHint: () => void }) {
  const { card } = problem;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="mb-3 text-2xl font-bold leading-tight">{card.title}</h1>
        <div className="flex flex-wrap gap-2">
          <Tag tone="outline">{card.difficulty[0].toUpperCase() + card.difficulty.slice(1)}</Tag>
          <Tag tone="muted">{TRACK_LABEL[card.track]}</Tag>
          <Tag tone="muted">{card.topic}</Tag>
          <Tag tone="muted">{card.minutes} min</Tag>
        </div>
      </div>
      <Prose text={problem.statement} className="answer-prose" />
      <div>
        <h2 className="mb-2 text-base font-bold">{problem.examples.length === 1 ? "Example" : "Examples"}</h2>
        <div className="space-y-2.5">
          {problem.examples.map((ex, i) => (
            <div key={i} className="code-block whitespace-pre-wrap break-words">
              <div>
                <strong>Input:</strong> {ex.input}
              </div>
              <div>
                <strong>Output:</strong> {ex.output}
              </div>
              {ex.explanation ? <div className="mt-1 text-[var(--color-text-muted)]">{ex.explanation}</div> : null}
            </div>
          ))}
        </div>
      </div>
      <div>
        <h2 className="mb-2 text-base font-bold">Constraints</h2>
        <ul className="answer-prose list-disc space-y-1 pl-5">
          {problem.constraints.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>
      <div className="space-y-3">
        {problem.hints.slice(0, hintsShown).map((h, i) => (
          <div key={i} className="hook">
            <p className="mb-0.5 text-sm font-semibold">Hint {i + 1}</p>
            <Prose text={h} className="answer-prose" />
          </div>
        ))}
        {hintsShown < problem.hints.length ? (
          <Button variant="secondary" size="sm" onClick={onHint}>
            <Lightbulb className="lucide h-4 w-4" /> Show hint {hintsShown + 1} of {problem.hints.length}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function Solution({
  slug,
  current,
  solution,
  onOpen,
}: {
  slug: string;
  current: ProblemLanguage;
  solution: ProblemSolutionView | null;
  onOpen: (s: ProblemSolutionView) => void;
}) {
  const [picked, setLanguage] = useState<ProblemLanguage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!solution) {
    return (
      <div className="space-y-4">
        <p className="answer-prose">Give it a real try first. The hints on the Problem tab go one step at a time.</p>
        {error ? <ErrorRegion title="The solution didn't open">{error}</ErrorRegion> : null}
        <Button
          variant="secondary"
          disabled={pending}
          busy={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await openProblemSolution(slug).catch(() => null);
              if (r?.ok) onOpen(r.value);
              else setError(r?.error.message ?? OFFLINE);
            })
          }
        >
          Show the solution
        </Button>
      </div>
    );
  }

  const languages = CODE_LANGUAGES.filter((l) => solution.code[l]);
  const wanted = picked ?? current;
  const language = solution.code[wanted] ? wanted : "javascript";
  return (
    <div className="space-y-4">
      <Prose text={solution.approach} className="answer-prose" />
      <dl className="grid gap-2.5 sm:grid-cols-2">
        <div className="tile">
          <dt className="text-xs text-[var(--color-text-muted)]">Time</dt>
          <dd className="text-sm font-semibold">{solution.optimalTime}</dd>
        </div>
        <div className="tile">
          <dt className="text-xs text-[var(--color-text-muted)]">Space</dt>
          <dd className="text-sm font-semibold">{solution.optimalSpace}</dd>
        </div>
      </dl>
      {languages.length > 1 ? (
        <div className="seg max-w-full overflow-x-auto" role="group" aria-label="Solution language">
          {languages.map((l) => (
            <button key={l} type="button" aria-pressed={l === language} onClick={() => setLanguage(l)}>
              {LANGUAGE_LABEL[l]}
            </button>
          ))}
        </div>
      ) : null}
      <pre className="code-block" tabIndex={0}>
        {solution.code[language]}
      </pre>
    </div>
  );
}

function Submissions({ submissions, busy, onLoad }: { submissions: SubmissionView[]; busy: boolean; onLoad: (s: SubmissionView) => void }) {
  if (submissions.length === 0) {
    return <p className="answer-prose">No submissions yet. Each one you make is kept here, with its code.</p>;
  }
  return (
    <ul className="space-y-2.5">
      {submissions.map((s) => (
        <li key={s.id}>
          <details className="rounded-[var(--radius-sm)] border border-[var(--color-line)]">
            <summary className="cursor-pointer px-3.5 py-2.5">
              <span className="font-semibold">
                {s.passed === s.total ? "Solved" : `${s.passed} of ${s.total} tests passed`}
              </span>
              <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]" suppressHydrationWarning>
                {LANGUAGE_LABEL[s.language]} · {new Date(s.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                {s.secondsUsed !== null ? ` · took ${formatClock(s.secondsUsed)}` : ""}
              </span>
            </summary>
            <div className="space-y-3 border-t border-[var(--color-line)] p-3">
              <pre className="code-block" tabIndex={0}>
                {s.code}
              </pre>
              <Button variant="secondary" size="sm" disabled={busy} onClick={() => onLoad(s)}>
                Put this in the editor
              </Button>
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}

function Notes({
  slug,
  notes,
  onChange,
}: {
  slug: string;
  notes: { text: string; saved: string };
  onChange: (update: (n: { text: string; saved: string }) => { text: string; saved: string }) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = notes.text !== notes.saved;

  const save = () => {
    if (!dirty || pending) return;
    const text = notes.text;
    start(async () => {
      setError(null);
      const r = await setProblemProgress({ slug, notes: text }).catch(() => null);
      if (r?.ok) onChange((n) => ({ ...n, saved: text }));
      else setError(r?.error.message ?? OFFLINE);
    });
  };

  return (
    <div className="space-y-3">
      <label htmlFor="problem-notes" className="block text-sm text-[var(--color-text-muted)]">
        What tripped you up, or what to say out loud next time. Only you can see this.
      </label>
      <textarea
        id="problem-notes"
        className="input"
        rows={12}
        maxLength={MAX_NOTES_CHARS}
        value={notes.text}
        onChange={(e) => onChange((n) => ({ ...n, text: e.target.value }))}
        onBlur={save}
      />
      {error ? <ErrorRegion title="Your note isn't saved">{error}</ErrorRegion> : null}
      <div className="flex items-center gap-3">
        <Button variant="secondary" size="sm" onClick={save} disabled={!dirty || pending} busy={pending}>
          Save note
        </Button>
        <span className="text-xs text-[var(--color-text-muted)]" role="status">
          {pending ? "Saving…" : dirty ? "Not saved yet" : notes.saved ? "Saved" : ""}
        </span>
      </div>
    </div>
  );
}
