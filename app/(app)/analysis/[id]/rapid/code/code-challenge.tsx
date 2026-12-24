"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Lightbulb,
  Play,
  Send,
  Shuffle,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  revealHint,
  revealSolution,
  runChallengeTests,
  startChallenge,
  submitChallenge,
} from "@/app/actions/drill";
import { Button, Card, ErrorRegion, Skeleton, Tag } from "@/components/ui";
import { WaitOverlay } from "@/components/wait-overlay";
import { useCodeRunner } from "@/components/code-runner";
import {
  CHALLENGE_MINUTES,
  CODE_LANGUAGES,
  DIFFICULTIES,
  LANGUAGE_LABEL,
  type CodeLanguage,
  type Difficulty,
} from "@/lib/domain/drill";
import type { ProblemRun } from "@/lib/domain/problems";
import { appError, err } from "@/lib/domain/types";
import { firstRunNote } from "@/lib/shared/runtimes";
import { Choice, Prose, formatClock, useCountdown, usePaidAction } from "../shared";
import type { AttemptView, ChallengeSummary, ChallengeView, SolutionView, TestRun } from "../types";

const CodeEditor = dynamic(() => import("@/components/code-editor"), {
  ssr: false,
  loading: () => <Skeleton className="m-4 h-40" />,
});

interface BankEntry {
  slug: string;
  title: string;
  difficulty: Difficulty;
  topic: string;
}

type Source = "bank" | "generated";

export function CodeChallenge({
  analysisId,
  summaries,
  initial,
  bank,
}: {
  analysisId: string;
  summaries: ChallengeSummary[];
  initial: ChallengeView | null;
  bank: BankEntry[];
}) {
  const router = useRouter();
  const [challenge, setChallenge] = useState<ChallengeView | null>(initial);
  const [source, setSource] = useState<Source>("bank");
  const [difficulty, setDifficulty] = useState<Difficulty>("hard");
  const [language, setLanguage] = useState<CodeLanguage>("python");
  const [slug, setSlug] = useState<string | null>(null);
  const start = usePaidAction<ChallengeView>();

  const open = (view: ChallengeView) => {
    setChallenge(view);
    router.replace(`?c=${view.id}`, { scroll: false });
  };

  if (challenge) {
    return (
      <Workspace
        key={challenge.id}
        challenge={challenge}
        onBack={() => {
          setChallenge(null);
          router.replace("?", { scroll: false });
          router.refresh();
        }}
      />
    );
  }

  const pool = bank.filter((p) => p.difficulty === difficulty);

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap gap-6">
        <Choice
          label="Problem"
          value={source}
          onChange={(v) => setSource(v)}
          disabled={start.pending}
          options={[
            { value: "bank", label: "Classic DSA" },
            { value: "generated", label: "From this posting" },
          ]}
        />
        <Choice
          label="Difficulty"
          value={difficulty}
          onChange={(d) => {
            setDifficulty(d);
            setSlug(null);
          }}
          disabled={start.pending}
          options={DIFFICULTIES.map((d) => ({
            value: d,
            label: `${d[0].toUpperCase()}${d.slice(1)} · ${CHALLENGE_MINUTES[d]} min`,
          }))}
        />
        <Choice
          label="Language"
          value={language}
          onChange={setLanguage}
          disabled={start.pending}
          options={CODE_LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_LABEL[l] }))}
        />
      </div>

      {language !== "javascript" ? (
        <p className="max-w-[760px] text-sm text-[var(--color-text-muted)]">
          {LANGUAGE_LABEL[language]} runs in your browser. {firstRunNote(language)}
        </p>
      ) : null}

      {source === "bank" ? (
        <div className="max-w-[760px]">
          <p className="eyebrow mb-3">Pick one, or let us choose</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              className="quiz-option items-center"
              data-result={slug === null ? "right" : undefined}
              onClick={() => setSlug(null)}
            >
              <Shuffle className="lucide h-4 w-4 flex-none" />
              <span>Surprise me</span>
            </button>
            {pool.map((p) => (
              <button
                key={p.slug}
                type="button"
                className="quiz-option items-center"
                data-result={slug === p.slug ? "right" : undefined}
                onClick={() => setSlug(p.slug)}
              >
                <span className="flex-1">{p.title}</span>
                <Tag tone="muted">{p.topic}</Tag>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="max-w-[760px] text-[var(--color-text-muted)]">
          A fresh problem set in this posting&apos;s domain, built on its technical requirements. Its hidden
          tests are run against a reference solution before you see them — any the reference fails are
          dropped, so you are never graded against a wrong answer.
        </p>
      )}

      {start.feedback}
      <WaitOverlay
        open={start.pending}
        kind="blobs"
        eyebrow="Code challenge"
        lines={["Writing the problem"]}
        sub="Every hidden test runs against a reference solution first."
        still="Still writing. Checking the tests takes a moment."
        long="Taking longer than usual. Hang tight."
      />

      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={() =>
            start.run(() => startChallenge({ analysisId, source, slug, difficulty, language }), open)
          }
          busy={start.pending}
          disabled={start.pending}
        >
          {source === "bank" ? <Play className="lucide h-4 w-4" /> : <Sparkles className="lucide h-4 w-4" />}
          {start.pending ? "Setting up…" : `Start the ${CHALLENGE_MINUTES[difficulty]}-minute clock`}
        </Button>
        <span className="text-xs text-[var(--color-text-muted)]">
          {source === "bank"
            ? "Free to start, and reviews are free."
            : "Uses one rapid prep session. Reviews inside it are free."}
        </span>
      </div>

      {summaries.length > 0 ? (
        <div className="max-w-[760px]">
          <p className="eyebrow mb-3">Earlier challenges</p>
          <ul className="space-y-2">
            {summaries.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="quiz-option items-center"
                  onClick={() => router.push(`?c=${s.id}`)}
                >
                  <span className="flex-1">
                    {s.title}
                    <span className="block text-xs font-medium text-[var(--color-text-muted)]">
                      {LANGUAGE_LABEL[s.language]} · {s.difficulty} ·{" "}
                      {new Date(s.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                    </span>
                  </span>
                  <Tag tone={s.lastVerdict === "Interview-ready answer" ? "ink" : s.lastVerdict ? "warn" : "muted"}>
                    {s.lastVerdict ?? "Not submitted"}
                  </Tag>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/* --------------------------------------------------------------- workspace */

/** What the review is told about a run in this browser: its counts, or why it has none. */
export function reportOf(run: ProblemRun | null): Parameters<typeof submitChallenge>[2] {
  // A runtime that never loaded says nothing about the code, so the review reads it instead.
  if (!run || run.neverRan) return null;
  if (run.error !== null) return { error: run.error };
  const failing = run.results.filter((r) => !r.passed).slice(0, 3);
  return { passed: run.passed, total: run.total, failing: failing.map(({ passed, input, expected, actual }) => ({ passed, input, expected, actual })) };
}

function draftKey(id: string) {
  return `rf-code-${id}`;
}

function Workspace({ challenge, onBack }: { challenge: ChallengeView; onBack: () => void }) {
  const [code, setCode] = useState(() => {
    try {
      return localStorage.getItem(draftKey(challenge.id)) ?? challenge.starter;
    } catch {
      return challenge.starter;
    }
  });
  const [hints, setHints] = useState(challenge.hints);
  const [solution, setSolution] = useState<SolutionView | null>(challenge.solution);
  const [confirmSolution, setConfirmSolution] = useState(false);
  const [run, setRun] = useState<TestRun | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [running, startRunning] = useTransition();
  const [attempts, setAttempts] = useState(challenge.attempts);
  const [freeError, setFreeError] = useState<string | null>(null);
  const [freePending, startFree] = useTransition();
  const submit = usePaidAction<AttemptView>();
  const runner = useCodeRunner(challenge.judge);
  const { language } = challenge;

  const endsAt = new Date(challenge.startedAt).getTime() + challenge.minutes * 60_000;
  const left = useCountdown(endsAt) ?? 0;

  useEffect(() => {
    try {
      localStorage.setItem(draftKey(challenge.id), code);
    } catch {
      /* a convenience, not storage */
    }
  }, [challenge.id, code]);

  /** Runs every test in this browser and shows what came back. Null for JavaScript, which the server runs. */
  const runHere = async (): Promise<ProblemRun | null> => {
    if (language === "javascript") return null;
    const result = await runner.run(language, code, challenge.testCount);
    // An old count beside a new error would read as this code's own.
    setRun(result.error === null ? result : null);
    setRunError(result.error);
    return result;
  };

  const runTests = () => {
    if (running || submit.pending) return;
    setRunError(null);
    startRunning(async () => {
      if (await runHere()) return;
      const result = await runChallengeTests(challenge.id, code);
      setRun(result.ok ? result.value : null);
      if (!result.ok) setRunError(result.error.message);
    });
  };

  // Leaving stops the run, and a run that was stopped is not a submission.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);

  const doSubmit = () => {
    setRunError(null);
    submit.run(
      async () => {
        const report = reportOf(await runHere());
        if (!here.current) return err(appError("invalid_input", "You left before the tests finished."));
        return submitChallenge(challenge.id, code, report);
      },
      (attempt) => setAttempts((a) => [attempt, ...a]),
    );
  };

  const latest = attempts[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm font-semibold">
          <ArrowLeft className="lucide h-4 w-4" /> All challenges
        </button>
        <div className="flex items-center gap-3">
          <span className="text-sm text-[var(--color-text-muted)]">{left >= 0 ? "Time left" : "Over time"}</span>
          <span className="clock text-2xl" data-over={left < 0 ? "true" : undefined}>
            {formatClock(left)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* ---------------------------------------------------- the problem */}
        <div className="space-y-5">
          <div>
            <div className="mb-2 flex flex-wrap gap-2">
              <Tag tone="pink">{challenge.topic}</Tag>
              <Tag tone="muted">{challenge.difficulty}</Tag>
              <Tag tone="outline">{LANGUAGE_LABEL[challenge.language]}</Tag>
              {challenge.source === "generated" ? <Tag tone="muted">From this posting</Tag> : null}
            </div>
            <h3 className="display text-[34px] leading-tight">{challenge.title}</h3>
          </div>
          <Prose text={challenge.statement} className="answer-prose" />

          <div className="space-y-3">
            {challenge.examples.map((ex, i) => (
              <div key={i} className="code-block whitespace-pre-wrap">
                <div>
                  <strong>Input:</strong> {ex.input}
                </div>
                <div>
                  <strong>Output:</strong> {ex.output}
                </div>
                {ex.explanation ? <div className="mt-1 opacity-80">{ex.explanation}</div> : null}
              </div>
            ))}
          </div>

          <div>
            <p className="eyebrow mb-2">Constraints</p>
            <ul className="answer-prose list-disc space-y-1 pl-5 text-[var(--color-text-muted)]">
              {challenge.constraints.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>

          {/* Hints, one at a time — each one used is part of the verdict. */}
          <div className="space-y-2">
            {hints.map((h, i) => (
              <div key={i} className="hook rise-in">
                <p className="eyebrow mb-1">Hint {i + 1}</p>
                <Prose text={h} className="answer-prose" />
              </div>
            ))}
            {freeError ? <ErrorRegion title="That didn't work">{freeError}</ErrorRegion> : null}
            <div className="flex flex-wrap gap-2 pt-1">
              {hints.length < challenge.hintsTotal ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={freePending}
                  onClick={() =>
                    startFree(async () => {
                      const r = await revealHint(challenge.id);
                      if (r.ok) setHints(r.value);
                      else setFreeError(r.error.message);
                    })
                  }
                >
                  <Lightbulb className="lucide h-4 w-4" />
                  Hint {hints.length + 1} of {challenge.hintsTotal}
                </Button>
              ) : null}
              {!solution ? (
                confirmSolution ? (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">Seeing it now counts against the verdict.</span>
                    <Button
                      size="sm"
                      disabled={freePending}
                      onClick={() =>
                        startFree(async () => {
                          const r = await revealSolution(challenge.id);
                          if (r.ok) setSolution(r.value);
                          else setFreeError(r.error.message);
                        })
                      }
                    >
                      Show it
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmSolution(false)}>
                      Keep going
                    </Button>
                  </span>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => setConfirmSolution(true)}>
                    <Eye className="lucide h-4 w-4" />
                    Full solution
                  </Button>
                )
              ) : null}
            </div>
          </div>

          {solution ? (
            <Card flat className="rise-in space-y-3">
              <p className="eyebrow">The solution</p>
              <Prose text={solution.approach} className="answer-prose" />
              <div className="flex flex-wrap gap-2">
                <Tag tone="ink">Time {solution.optimalTime}</Tag>
                <Tag tone="ink">Space {solution.optimalSpace}</Tag>
              </div>
              <pre className="code-block">{solution.code}</pre>
            </Card>
          ) : null}
        </div>

        {/* ---------------------------------------------------- the editor */}
        <div className="space-y-4">
          <div className="code-frame">
            <CodeEditor value={code} language={language} onChange={setCode} onRun={runTests} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={runTests} disabled={running || submit.pending} busy={running}>
              <Play className="lucide h-4 w-4" />
              {running ? "Running…" : "Run tests"}
            </Button>
            <Button onClick={doSubmit} disabled={submit.pending || running} busy={submit.pending}>
              <Send className="lucide h-4 w-4" />
              {!submit.pending ? "Submit for review" : runner.progress ? "Running the tests…" : "Reviewing…"}
            </Button>
            <button
              type="button"
              className="text-sm text-[var(--color-text-muted)] underline underline-offset-4"
              onClick={() => setCode(challenge.starter)}
            >
              Reset code
            </button>
          </div>
          <p role="status" className="text-xs text-[var(--color-text-muted)]">
            {runner.progress?.line ??
              `Runs ${challenge.testCount} hidden tests ${
                language === "javascript" ? "in a sandbox." : `in your browser. ${firstRunNote(language)}`
              } Ctrl/⌘ + Enter runs them.`}
          </p>

          {runError ? (
            <ErrorRegion title="The tests didn't finish">
              <span className="whitespace-pre-line">{runError}</span>
            </ErrorRegion>
          ) : null}
          {run ? <TestResults run={run} /> : null}
          {submit.feedback}
          {submit.pending && !runner.progress ? (
            <Card role="status" aria-label="Reviewing your code" className="space-y-3">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </Card>
          ) : null}
          {latest ? <ReviewPanel attempt={latest} minutes={challenge.minutes} /> : null}
          {attempts.length > 1 ? (
            <p className="text-xs text-[var(--color-text-muted)]">
              Earlier: {attempts.slice(1).map((a) => a.verdict.label).join(" · ")}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- tests */

export function TestResults({ run }: { run: TestRun }) {
  if (run.total === 0) return <Card flat>None of this problem&apos;s tests can run in this language. Submit it to have it read instead.</Card>;
  const allPassed = run.passed === run.total;
  return (
    <Card flat className="rise-in space-y-3">
      <p className="flex items-center gap-2 font-extrabold">
        {allPassed ? (
          <CheckCircle2 className="lucide h-5 w-5 text-[var(--color-sage-700)]" />
        ) : (
          <XCircle className="lucide h-5 w-5 text-[var(--color-danger-700)]" />
        )}
        {run.passed} of {run.total} tests passed
      </p>
      <ul className="space-y-2">
        {run.results
          .filter((r) => !r.passed)
          .slice(0, 3)
          .map((r, i) => (
            <li key={i} className="code-block whitespace-pre-wrap text-xs">
              <div>
                <strong>Input:</strong> {r.input}
              </div>
              <div>
                <strong>Expected:</strong> {r.expected}
              </div>
              <div>
                <strong>Got:</strong> {r.actual}
              </div>
            </li>
          ))}
      </ul>
    </Card>
  );
}

/* ------------------------------------------------------------------ review */

const VERDICT_WORD = { optimal: "Optimal", acceptable: "Acceptable", suboptimal: "Suboptimal" } as const;
const CORRECT_WORD = {
  correct: "Correct",
  likely_correct: "Likely correct",
  partially_correct: "Partly correct",
  incorrect: "Incorrect",
} as const;

function ReviewPanel({ attempt, minutes }: { attempt: AttemptView; minutes: number }) {
  const r = attempt.review;
  const tone =
    attempt.verdict.label === "Interview-ready answer" ? "card-pink" : attempt.verdict.label === "Solid, with gaps" ? "card-accent" : "";
  return (
    <div className="rise-in space-y-4">
      <div className={`card ${tone}`}>
        <p className="eyebrow mb-1">Your review</p>
        <p className="display text-[32px] leading-tight">{attempt.verdict.label}</p>
        <ul className="mt-3 space-y-1 text-sm font-semibold">
          {attempt.verdict.reasons.map((reason, i) => (
            <li key={i}>· {reason}</li>
          ))}
        </ul>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Time complexity" value={r.timeComplexity} note={`${VERDICT_WORD[r.timeVerdict]} · best ${attempt.optimalTime}`} />
        <Metric label="Space complexity" value={r.spaceComplexity} note={`${VERDICT_WORD[r.spaceVerdict]} · best ${attempt.optimalSpace}`} />
        <Metric
          plain
          label="Correctness"
          value={CORRECT_WORD[r.correctness]}
          note={attempt.tests ? `${attempt.tests.passed} of ${attempt.tests.total} tests` : "No tests counted"}
        />
      </div>
      <p className="text-xs text-[var(--color-text-muted)]">
        Took {formatClock(attempt.secondsUsed)} of {minutes}:00.
      </p>

      <Card flat className="space-y-4">
        <Prose text={r.analysis} className="answer-prose" />
        {r.edgeCases.length ? <ReviewList title="Edge cases it misses" items={r.edgeCases} /> : null}
        {r.strengths.length ? <ReviewList title="What works" items={r.strengths} /> : null}
        <ReviewList title="Make it better" items={r.improvements} />
      </Card>
    </div>
  );
}

function Metric({ label, value, note, plain }: { label: string; value: string; note: string; plain?: boolean }) {
  return (
    <Card flat className="space-y-1">
      <p className="eyebrow">{label}</p>
      <p className={`${plain ? "" : "font-mono "}text-lg font-extrabold`}>{value}</p>
      <p className="text-xs text-[var(--color-text-muted)]">{note}</p>
    </Card>
  );
}

function ReviewList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="eyebrow mb-1.5">{title}</p>
      <ul className="answer-prose list-disc space-y-1 pl-5">
        {items.map((item, i) => (
          <li key={i}>
            <Prose text={item} className="inline" />
          </li>
        ))}
      </ul>
    </div>
  );
}
