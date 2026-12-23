"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Bookmark, Eye, Pause, Play, RotateCcw, Send, Timer } from "lucide-react";
import { runProblem, setProblemProgress, submitProblem } from "@/app/actions/problems";
import { useCodeRunner } from "@/components/code-runner";
import { Button, Skeleton } from "@/components/ui";
import { LANGUAGE_LABEL, MAX_CODE_CHARS } from "@/lib/domain/drill";
import { formatClock } from "@/lib/domain/practice";
import {
  MAX_PROBLEM_SECONDS,
  PROBLEM_LANGUAGES,
  SAMPLE_CASES,
  type ProblemLanguage,
  type ProblemRun,
  type ProblemState,
  type SubmissionView,
} from "@/lib/domain/problems";
import { RUNTIMES } from "@/lib/shared/runtimes";
import { LIST_QUERY_KEY } from "../list-query";
import { ProblemPanel } from "./problem-panel";
import { ResultsPanel, type Outcome } from "./results-panel";
import type { ProblemView } from "./types";

const CodeEditor = dynamic(() => import("./code-editor"), {
  ssr: false,
  loading: () => <Skeleton className="m-4 h-40" />,
});

// The tracer brings a parser for every language, so it loads when it is asked for.
const Visualiser = dynamic(() => import("./visualiser/visualiser"), {
  ssr: false,
  loading: () => (
    <section className="workbench-panel" data-panel="visualiser" aria-label="Visualiser">
      <Skeleton className="m-4 h-40" />
    </section>
  ),
});

const OFFLINE = "We couldn't reach Roleform. Your code is still here. Check your connection and try again.";
const draftKey = (slug: string, language: ProblemLanguage) => `rf-problem-${slug}-${language}`;

const LANGUAGE_KEY = "rf-practice-language";
/** What the first run of each browser language downloads. */
const DOWNLOAD = { python: "the Python runtime", java: "the Java compiler", cpp: "the C++ compiler" } as const;
/** Languages already run since the app loaded, on any problem: the browser has them now. */
const fetched = new Set<ProblemLanguage>();

function readLanguage(): ProblemLanguage | null {
  try {
    const stored = localStorage.getItem(LANGUAGE_KEY);
    return PROBLEM_LANGUAGES.find((l) => l === stored) ?? null;
  } catch {
    return null;
  }
}

function rememberLanguage(language: ProblemLanguage) {
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    /* a convenience, not storage */
  }
}

function readDraft(slug: string, language: ProblemLanguage): string | null {
  try {
    return localStorage.getItem(draftKey(slug, language));
  } catch {
    return null;
  }
}

export function Workbench({
  problem,
  saved,
  next,
}: {
  problem: ProblemView;
  saved: ProblemState;
  next: { slug: string; title: string } | null;
}) {
  const { slug, languages, minutes } = problem.card;
  const [language, setLanguage] = useState<ProblemLanguage>("javascript");
  const [code, setCode] = useState(problem.starters.javascript ?? "");
  const [submissions, setSubmissions] = useState(saved.submissions);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<"run" | "submit" | null>(null);
  const [bookmarked, setBookmarked] = useState(saved.bookmarked);
  const [watching, setWatching] = useState(false);
  const [mark, setMark] = useState<number | null>(null);
  const runner = useCodeRunner(problem.judge);
  const timer = useStopwatch();
  const listHref = useListHref();

  /** The language and its code change together, so one language's code never reaches another's draft. */
  const show = (l: ProblemLanguage, draft = readDraft(slug, l) ?? problem.starters[l] ?? "") => {
    setLanguage(l);
    setCode(draft);
  };

  // The choice and the draft are read after mount: the server cannot see them,
  // and the two must render the same thing first.
  useEffect(() => {
    const l = readLanguage();
    show(l && languages.includes(l) ? l : "javascript");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once: the page is keyed by problem
  }, []);

  const pick = (l: ProblemLanguage) => {
    rememberLanguage(l);
    show(l);
  };

  const edit = (value: string) => {
    setCode(value);
    try {
      localStorage.setItem(draftKey(slug, language), value);
    } catch {
      /* a convenience, not storage */
    }
  };

  /** Whether there is code to run at all; says why when there isn't. */
  const runnable = (): boolean => {
    if (code.trim() && code.length <= MAX_CODE_CHARS) return true;
    setFailure(code.trim() ? `Keep it under ${MAX_CODE_CHARS.toLocaleString("en")} characters.` : "Write some code first.");
    return false;
  };

  const watch = () => {
    if (busy || !runnable()) return;
    setFailure(null);
    if (language !== "javascript") fetched.add(language);
    setWatching(true);
  };
  const stopWatching = () => {
    setWatching(false);
    setMark(null);
  };

  const attempt = async (kind: "run" | "submit") => {
    if (busy || watching || !runnable()) return;
    setBusy(kind);
    setFailure(null);
    fetched.add(language);
    try {
      // Every language but JavaScript runs in this tab, and its Run never reaches the server.
      const local =
        language === "javascript" ? null : await runner.run(language, code, kind === "run" ? SAMPLE_CASES : problem.caseCount);
      if (kind === "run") {
        if (local) return setOutcome({ kind, run: local });
        const r = await runProblem({ slug, code });
        if (r.ok) setOutcome({ kind, run: r.value });
        else setFailure(r.error.message);
        return;
      }
      // A run that stopped early has no result to record.
      if (local?.error) return setOutcome({ kind, run: local });
      const r = await submitProblem({
        slug,
        language,
        code,
        ...(timer.seconds > 0 ? { secondsUsed: Math.min(timer.seconds, MAX_PROBLEM_SECONDS) } : {}),
        ...(local ? { browserRun: { passed: local.passed, total: local.total } } : {}),
      });
      if (!r.ok) return setFailure(r.error.message);
      const run = r.value.run ?? local;
      if (run) setOutcome({ kind, run });
      const { submission } = r.value;
      if (submission) setSubmissions((s) => [submission, ...s]);
      if (run && run.passed === run.total) timer.pause();
    } catch {
      setFailure(OFFLINE);
    } finally {
      setBusy(null);
    }
  };

  const load = (s: SubmissionView) => {
    try {
      localStorage.setItem(draftKey(slug, s.language), s.code);
    } catch {
      /* a convenience, not storage */
    }
    rememberLanguage(s.language);
    show(s.language, s.code);
  };

  const toggleBookmark = async () => {
    const on = !bookmarked;
    setBookmarked(on);
    const r = await setProblemProgress({ slug, bookmarked: on }).catch(() => null);
    if (!r?.ok) {
      setBookmarked(!on);
      setFailure(r?.error.message ?? OFFLINE);
    }
  };

  const busyLine =
    busy === null
      ? null
      : (runner.progress?.line ?? (busy === "run" ? "Running the first tests…" : "Running every test…"));
  const download = language === "javascript" || fetched.has(language) ? null : language;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Link href={listHref} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold">
          <ArrowLeft className="lucide h-4 w-4" /> All problems
        </Link>
        <div className="flex items-center gap-2">
          <button type="button" className="chip" onClick={timer.running ? timer.pause : timer.start} aria-pressed={timer.running}>
            {timer.running ? <Pause aria-hidden /> : <Timer aria-hidden />}
            <span className="tabular-nums">
              {timer.seconds > 0 || timer.running
                ? `${formatClock(timer.seconds)} of ${minutes}:00`
                : `Start timer · ${minutes} min`}
            </span>
          </button>
          <button type="button" className="chip" aria-pressed={bookmarked} onClick={toggleBookmark}>
            <Bookmark aria-hidden fill={bookmarked ? "currentColor" : "none"} />
            <span className="chip-label">{bookmarked ? "Bookmarked" : "Bookmark"}</span>
          </button>
        </div>
      </div>

      <div className="workbench" data-mode={watching ? "visualise" : undefined}>
        <ProblemPanel
          problem={problem}
          language={language}
          submissions={submissions}
          initialNotes={saved.notes}
          busy={busy !== null}
          onLoad={load}
        />

        <section className="workbench-panel" data-panel="editor" aria-label="Editor">
          <div className="workbench-head">
            {languages.length > 1 ? (
              <span className="field-inline">
                <select
                  className="input input-inline cursor-pointer"
                  aria-label="Language"
                  value={language}
                  disabled={busy !== null || watching}
                  onChange={(e) => pick(e.target.value as ProblemLanguage)}
                >
                  {languages.map((l) => (
                    <option key={l} value={l}>
                      {LANGUAGE_LABEL[l]}
                    </option>
                  ))}
                </select>
              </span>
            ) : (
              <span className="px-1 text-sm font-semibold">{LANGUAGE_LABEL[language]}</span>
            )}
            <div className="ml-auto flex items-center gap-2" hidden={watching}>
              <button
                type="button"
                className="icon-btn"
                aria-label="Reset to the starter code"
                title="Reset to the starter code"
                disabled={busy !== null}
                onClick={() => edit(problem.starters[language] ?? "")}
              >
                <RotateCcw className="lucide h-4 w-4" aria-hidden />
              </button>
              {problem.judge ? (
                <button type="button" className="btn btn-sm" disabled={busy !== null} onClick={watch} title="See each step, and how time and memory grow">
                  <Eye className="lucide h-4 w-4" aria-hidden /> Visualise
                </button>
              ) : null}
              <Button variant="secondary" size="sm" disabled={busy !== null} busy={busy === "run"} onClick={() => attempt("run")} title="Ctrl or ⌘ + Enter">
                <Play className="lucide h-4 w-4" /> Run
              </Button>
              <Button size="sm" disabled={busy !== null} busy={busy === "submit"} onClick={() => attempt("submit")}>
                <Send className="lucide h-4 w-4" /> Submit
              </Button>
            </div>
          </div>
          <div className="workbench-editor">
            <CodeEditor key={language} value={code} language={language} onChange={edit} onRun={() => void attempt("run")} readOnly={watching} markLine={mark} />
          </div>
          {download ? (
            <p className="border-t border-[var(--color-line)] px-3 py-2 text-xs text-[var(--color-text-muted)]">
              The first run downloads {DOWNLOAD[download]}, about {RUNTIMES[download].megabytes} MB. Your code stays in this
              browser until you submit it.
            </p>
          ) : null}
        </section>

        {watching && problem.judge ? (
          <Visualiser slug={slug} judge={problem.judge} language={language} code={code} getEngine={runner.getEngine} onMark={setMark} onClose={stopWatching} />
        ) : null}

        <ResultsPanel
          outcome={outcome}
          failure={failure}
          busy={busyLine}
          sampleCount={Math.min(SAMPLE_CASES, problem.caseCount)}
          caseCount={problem.caseCount}
          next={next}
        />
      </div>
    </div>
  );
}

/** Counts up while running. Optional: nobody is on a clock unless they start one. */
function useStopwatch() {
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const base = useRef(0);

  useEffect(() => {
    if (!running) return;
    const from = Date.now() - base.current * 1000;
    const id = setInterval(() => {
      base.current = Math.floor((Date.now() - from) / 1000);
      setSeconds(base.current);
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  return { seconds, running, start: () => setRunning(true), pause: () => setRunning(false) };
}

/** Back to the list as it was left, filters and all. */
function useListHref(): string {
  const [href, setHref] = useState("/practice");
  useEffect(() => {
    try {
      const query = sessionStorage.getItem(LIST_QUERY_KEY);
      if (query) setHref(`/practice?${query}`);
    } catch {
      /* a convenience, not storage */
    }
  }, []);
  return href;
}
