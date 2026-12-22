"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Bookmark, Pause, Play, Send, Timer } from "lucide-react";
import { runProblem, setProblemProgress, submitProblem } from "@/app/actions/problems";
import { usePythonRunner } from "@/components/python-runner";
import { Button, Skeleton } from "@/components/ui";
import { LANGUAGE_LABEL, MAX_CODE_CHARS } from "@/lib/domain/drill";
import { formatClock } from "@/lib/domain/practice";
import {
  MAX_PROBLEM_SECONDS,
  SAMPLE_CASES,
  type ProblemLanguage,
  type ProblemRun,
  type ProblemState,
  type SubmissionView,
} from "@/lib/domain/problems";
import { LIST_QUERY_KEY } from "../list-query";
import { ProblemPanel } from "./problem-panel";
import { ResultsPanel, type Outcome } from "./results-panel";
import type { ProblemView } from "./types";

const CodeEditor = dynamic(() => import("./code-editor"), {
  ssr: false,
  loading: () => <Skeleton className="m-4 h-40" />,
});

const OFFLINE = "We couldn't reach Roleform. Your code is still here. Check your connection and try again.";
const draftKey = (slug: string, language: ProblemLanguage) => `rf-problem-${slug}-${language}`;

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
  const python = usePythonRunner();
  const timer = useStopwatch();
  const listHref = useListHref();

  // The draft is read after mount: the server cannot see it, and the two must
  // render the same thing first.
  useEffect(() => {
    setCode(readDraft(slug, language) ?? problem.starters[language] ?? "");
  }, [slug, language, problem.starters]);

  const edit = (value: string) => {
    setCode(value);
    try {
      localStorage.setItem(draftKey(slug, language), value);
    } catch {
      /* a convenience, not storage */
    }
  };

  /** Python runs in this tab; its results are put in the shape the server's have. */
  const runPython = async (count: number): Promise<ProblemRun | { failure: string }> => {
    if (!problem.python) return { failure: "This problem has no Python tests." };
    const cases = problem.python.cases.slice(0, count);
    const r = await python.run(code, problem.python.entry, cases);
    if ("error" in r) {
      return { results: [], passed: 0, total: cases.length, logs: [], error: r.error };
    }
    return {
      results: r.results.map((c, i) => ({ ...c, name: `Case ${i + 1}`, input: cases[i].shown, logs: [] })),
      passed: r.passed,
      total: r.total,
      logs: r.logs,
      error: null,
    };
  };

  const attempt = async (kind: "run" | "submit") => {
    if (busy) return;
    if (!code.trim() || code.length > MAX_CODE_CHARS) {
      setFailure(code.trim() ? `Keep it under ${MAX_CODE_CHARS.toLocaleString("en")} characters.` : "Write some code first.");
      return;
    }
    setBusy(kind);
    setFailure(null);
    try {
      if (kind === "run") {
        const r = language === "python" ? await runPython(SAMPLE_CASES) : await runProblem({ slug, code });
        if ("failure" in r) setFailure(r.failure);
        else if (!("ok" in r)) setOutcome({ kind, run: r });
        else if (r.ok) setOutcome({ kind, run: r.value });
        else setFailure(r.error.message);
        return;
      }
      const local = language === "python" ? await runPython(problem.caseCount) : null;
      if (local && "failure" in local) return setFailure(local.failure);
      // Python that didn't load ran no tests, so there is nothing to record.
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
      setSubmissions((s) => [r.value.submission, ...s]);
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
    if (s.language === language) setCode(s.code);
    else setLanguage(s.language);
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
      : language === "python" && !python.loaded
        ? "Loading Python. The first run takes a few seconds…"
        : busy === "run"
          ? "Running the first tests…"
          : "Running every test…";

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

      <div className="workbench">
        <ProblemPanel problem={problem} submissions={submissions} initialNotes={saved.notes} onLoad={load} />

        <section className="workbench-panel" data-panel="editor" aria-label="Editor">
          <div className="workbench-head">
            {languages.length > 1 ? (
              <div className="seg" role="group" aria-label="Language">
                {languages.map((l) => (
                  <button key={l} type="button" aria-pressed={l === language} disabled={busy !== null} onClick={() => setLanguage(l)}>
                    {LANGUAGE_LABEL[l]}
                  </button>
                ))}
              </div>
            ) : (
              <span className="px-1 text-sm font-semibold">{LANGUAGE_LABEL[language]}</span>
            )}
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => edit(problem.starters[language] ?? "")}>
                Reset
              </Button>
              <Button variant="secondary" size="sm" disabled={busy !== null} busy={busy === "run"} onClick={() => attempt("run")} title="Ctrl or ⌘ + Enter">
                <Play className="lucide h-4 w-4" /> Run
              </Button>
              <Button size="sm" disabled={busy !== null} busy={busy === "submit"} onClick={() => attempt("submit")}>
                <Send className="lucide h-4 w-4" /> Submit
              </Button>
            </div>
          </div>
          <div className="workbench-editor">
            <CodeEditor key={language} value={code} language={language} onChange={edit} onRun={() => void attempt("run")} />
          </div>
        </section>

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
