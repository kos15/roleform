"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Star } from "lucide-react";
import { Button, Card, ErrorRegion, Tag } from "@/components/ui";
import { CapWallDialog } from "@/components/cap-wall";
import { TokenWallDialog } from "@/components/token-wall";
import type { CapWall } from "@/lib/domain/quotas";
import type { TokenWall } from "@/lib/domain/tokens";
import { gradeAttempt, saveAttempt, setQuestionPractice } from "@/app/actions/practice";
import {
  checkpointsMet,
  currentRatings,
  DEFAULT_FILTER,
  pickNext,
  practicePool,
  startableFilter,
  TIMER_PRESETS,
  TYPE_ORDER,
  type PoolFilter,
  type PracticeRating,
} from "@/lib/domain/practice";
import type { StoredGrade } from "@/lib/ai/schemas/answer-grade";
import { GradeCard } from "./grade-card";
import { GradeControl } from "./grade-control";
import { PracticeOverview } from "./practice-overview";
import { PracticeTimer } from "./practice-timer";
import { RevealPanel } from "./reveal-panel";
import {
  TYPE_LABEL,
  type AttemptView,
  type GradingState,
  type PracticeQuestionView,
  type RecentGradeView,
} from "./types";

const MIN_ANSWER = 50;

function snippet(text: string): string {
  return text.length > 60 ? `${text.slice(0, 57)}...` : text;
}

/** The Practice screen (F34): the overview, and the timed Grill behind its button. */
export function PracticeClient({
  analysisId: _analysisId, // the page passes it for symmetry; every action re-reads it server-side
  questions,
  attempts: initialAttempts,
  recentGrades,
  grading,
}: {
  analysisId: string;
  questions: PracticeQuestionView[];
  attempts: AttemptView[];
  recentGrades: RecentGradeView[];
  grading: GradingState;
}) {
  const [mode, setMode] = useState<"overview" | "grill">("overview");
  const [attempts, setAttempts] = useState(initialAttempts);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [filter, setFilter] = useState<PoolFilter>(DEFAULT_FILTER);
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [ticks, setTicks] = useState<boolean[]>([false, false, false]);
  const [rating, setRating] = useState<PracticeRating | null>(null);
  const [attemptId, setAttemptId] = useState<string | undefined>(undefined);
  const [grade, setGrade] = useState<StoredGrade | null>(null);
  const [saving, startSaving] = useTransition();
  const [gradePending, startGrading] = useTransition();
  const [total, setTotal] = useState<number>(TIMER_PRESETS[1]);
  const [left, setLeft] = useState<number>(TIMER_PRESETS[1]);
  const [running, setRunning] = useState(false);
  const shownAt = useRef(0);
  const [starred, setStarred] = useState(() => new Map(questions.map((q) => [q.id, q.starred])));
  const [notes, setNotes] = useState(() => new Map(questions.map((q) => [q.id, q.notes])));
  const [recent, setRecent] = useState(recentGrades);
  const [capWall, setCapWall] = useState<CapWall | null>(null);
  const [tokenWall, setTokenWall] = useState<TokenWall | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Starts as UTC so the server and first client render agree; the browser's own zone arrives after mount.
  const [timeZone, setTimeZone] = useState("UTC");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    setNow(new Date());
  }, []);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          setRunning(false);
          return 0;
        }
        return l - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running]);

  const ratings = useMemo(
    () =>
      currentRatings(attempts.map((a) => ({ questionId: a.questionId, rating: a.rating, createdAt: new Date(a.createdAt) }))),
    [attempts],
  );
  const starredIds = useMemo(() => new Set([...starred].filter(([, v]) => v).map(([k]) => k)), [starred]);
  const types = TYPE_ORDER.filter((t) => questions.some((q) => q.type === t));
  const question = questions.find((q) => q.id === currentId) ?? null;

  function show(id: string | null) {
    setCurrentId(id);
    setAnswer("");
    setRevealed(false);
    setTicks([false, false, false]);
    setRating(null);
    setAttemptId(undefined);
    setGrade(null);
    setError(null);
    shownAt.current = Date.now();
  }

  function next(exclude: string | null, using: PoolFilter = filter) {
    show(pickNext(practicePool(questions, ratings, starredIds, using), exclude));
  }

  function start(id?: string) {
    setMode("grill");
    if (id) show(id);
    else {
      // A filter that matches nothing must never strand the member on the overview.
      const using = startableFilter(questions, ratings, starredIds, filter);
      setFilter(using);
      next(null, using);
    }
  }

  function nextOrReset(exclude: string) {
    const using = startableFilter(questions, ratings, starredIds, filter);
    if (using !== filter) setFilter(using);
    next(exclude, using);
  }

  function rate(r: PracticeRating) {
    if (!question) return;
    setRating(r);
    setError(null);
    startSaving(async () => {
      const res = await saveAttempt({
        questionId: question.id,
        attemptId,
        rating: r,
        checkpointsTicked: revealed ? ticks : undefined,
        secondsUsed: Math.min(3600, Math.round((Date.now() - shownAt.current) / 1000)),
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      const id = res.value.attemptId;
      setAttemptId(id);
      setAttempts((prev) =>
        prev.some((a) => a.id === id)
          ? prev.map((a) => (a.id === id ? { ...a, rating: r } : a))
          : [...prev, { id, questionId: question.id, rating: r, createdAt: new Date().toISOString() }],
      );
    });
  }

  function runGrade() {
    if (!question) return;
    setError(null);
    startGrading(async () => {
      let res: Awaited<ReturnType<typeof gradeAttempt>>;
      try {
        res = await gradeAttempt({ questionId: question.id, attemptId, answerText: answer });
      } catch {
        setError("We couldn't grade that just now. Your answer is still here; try again.");
        return;
      }
      if (!res.ok) {
        if (res.error.capWall) setCapWall(res.error.capWall);
        else if (res.error.wall) setTokenWall(res.error.wall);
        else setError(res.error.message);
        return;
      }
      setGrade(res.value.grade);
      setAttemptId(res.value.attemptId);
      setRecent((prev) => [
        {
          attemptId: res.value.attemptId,
          questionId: question.id,
          gradedAt: new Date().toISOString(),
          grade: res.value.grade,
        },
        ...prev.filter((r) => r.attemptId !== res.value.attemptId),
      ]);
    });
  }

  function toggleStar() {
    if (!question) return;
    const value = !starred.get(question.id);
    setStarred((prev) => new Map(prev).set(question.id, value));
    startSaving(async () => {
      const res = await setQuestionPractice({ questionId: question.id, starred: value });
      if (!res.ok) {
        setStarred((prev) => new Map(prev).set(question.id, !value));
        setError(res.error.message);
      }
    });
  }

  function saveNotes(value: string, previous: string) {
    if (!question) return;
    startSaving(async () => {
      const res = await setQuestionPractice({ questionId: question.id, notes: value });
      if (!res.ok) {
        setNotes((prev) => new Map(prev).set(question.id, previous));
        setError(res.error.message);
      }
    });
  }

  function openRecent(id: string) {
    const r = recent.find((x) => x.attemptId === id);
    if (!r) return;
    show(r.questionId);
    setAttemptId(r.attemptId);
    setGrade(r.grade);
  }

  function setFilterPatch(patch: Partial<PoolFilter>) {
    setFilter((f) => ({ ...f, ...patch }));
  }

  const dialogs = (
    <>
      {capWall ? <CapWallDialog wall={capWall} onClose={() => setCapWall(null)} /> : null}
      {tokenWall ? <TokenWallDialog wall={tokenWall} onClose={() => setTokenWall(null)} /> : null}
    </>
  );

  if (mode === "overview" || !question) {
    // Filters live only in the Grill, so a dead-end filter is cleared on the way out.
    if (mode === "grill" && filter !== DEFAULT_FILTER) setFilter(DEFAULT_FILTER);
    return (
      <>
        {dialogs}
        {mode === "grill" ? (
          <p className="note mb-4">Nothing matches those filters. Loosen them and try again.</p>
        ) : null}
        <PracticeOverview
          questions={questions}
          attempts={attempts}
          timeZone={timeZone}
          now={now}
          onStart={() => start()}
          onOpen={(id) => start(id)}
        />
      </>
    );
  }

  const recentItems = recent.map((r) => ({
    attemptId: r.attemptId,
    snippet: snippet(questions.find((q) => q.id === r.questionId)?.text ?? ""),
    met: checkpointsMet(r.grade),
  }));

  return (
    <div className="practice-grid">
      {dialogs}
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <select
            className="input w-auto"
            aria-label="Question pool"
            value={filter.pool}
            onChange={(e) => setFilterPatch({ pool: e.target.value as PoolFilter["pool"] })}
          >
            <option value="all">All types</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
            <option value="starred">Starred</option>
          </select>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={filter.skipNailed}
              onChange={(e) => setFilterPatch({ skipNailed: e.target.checked })}
            />
            Skip nailed
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={filter.weakShakyOnly}
              onChange={(e) => setFilterPatch({ weakShakyOnly: e.target.checked })}
            />
            Weak &amp; shaky only
          </label>
          <Button type="button" variant="secondary" size="sm" onClick={() => nextOrReset(question.id)}>
            New question
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setMode("overview")}>
            Overview
          </Button>
        </div>

        <Card>
          <div className="flex items-start justify-between gap-3">
            <p className="q-text min-w-0 flex-1 [text-wrap:pretty]">{question.text}</p>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-pressed={starred.get(question.id) ?? false}
              aria-label="Star this question"
              onClick={toggleStar}
            >
              <Star
                className="lucide h-[18px] w-[18px]"
                strokeWidth={2.25}
                fill={starred.get(question.id) ? "currentColor" : "none"}
              />
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <Tag tone={question.type === "gap" ? "pink" : "default"}>{TYPE_LABEL[question.type]}</Tag>
            {question.likely ? <Tag tone="accent">Most likely</Tag> : null}
          </div>

          <div className="field mt-4">
            <label htmlFor="practice-answer">Your answer — as you&apos;d say it in the room</label>
            <textarea
              id="practice-answer"
              className="input"
              rows={7}
              maxLength={4000}
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                // A new wording is a new attempt: the old grade and attempt no longer describe it.
                if (grade) {
                  setGrade(null);
                  setAttemptId(undefined);
                }
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GradeControl
              grading={grading}
              disabled={answer.trim().length < MIN_ANSWER}
              pending={gradePending || saving}
              hint={`Write ${MIN_ANSWER - answer.trim().length} more characters to grade it. ${answer.length} of 4000.`}
              onGrade={runGrade}
            />
            <Button type="button" variant="secondary" onClick={() => setRevealed(true)}>
              Reveal framework
            </Button>
            <Button type="button" variant="ghost" onClick={() => nextOrReset(question.id)}>
              Next question
            </Button>
          </div>

          {error ? (
            <div className="mt-3">
              <ErrorRegion title={error} />
            </div>
          ) : null}

          {grade ? <GradeCard grade={grade} /> : null}

          {revealed ? (
            <RevealPanel
              question={question}
              ticks={ticks}
              onTick={(i) => setTicks((t) => t.map((v, n) => (n === i ? !v : v)))}
              rating={rating}
              onRate={rate}
              saving={saving || gradePending}
            />
          ) : null}

          <details className="mt-4">
            <summary className="font-extrabold">Notes</summary>
            <textarea
              key={question.id}
              className="input mt-2"
              rows={3}
              maxLength={2000}
              aria-label="Notes"
              defaultValue={notes.get(question.id) ?? ""}
              onBlur={(e) => {
                const value = e.target.value;
                const previous = notes.get(question.id) ?? "";
                if (value === previous) return;
                setNotes((prev) => new Map(prev).set(question.id, value));
                saveNotes(value, previous);
              }}
            />
          </details>
        </Card>
      </div>

      <PracticeTimer
        total={total}
        left={left}
        running={running}
        onStart={() => setRunning((r) => !r && left > 0)}
        onReset={() => {
          setRunning(false);
          setLeft(total);
        }}
        onPreset={(s) => {
          setRunning(false);
          setTotal(s);
          setLeft(s);
        }}
        recent={recentItems}
        onOpenRecent={openRecent}
      />
    </div>
  );
}
