import {
  blisterByType,
  currentRatings,
  heatLevel,
  nailedLine,
  practiceCounts,
  practiceDays,
  streak,
  weakestAreas,
  type PracticeRating,
} from "@/lib/domain/practice";
import { TYPE_LABEL, type AttemptView, type PracticeQuestionView } from "./types";

const RATING_WORD: Record<PracticeRating | "none", string> = {
  none: "Not yet",
  weak: "Weak",
  shaky: "Shaky",
  nailed: "Nailed",
};

function snippet(text: string): string {
  return text.length > 60 ? `${text.slice(0, 57)}...` : text;
}

function repWord(n: number): string {
  return `${n} ${n === 1 ? "rep" : "reps"}`;
}

/** The Practice overview (F34). Counts only (N16); no hooks, so it renders on the server. */
export function PracticeOverview({
  questions,
  attempts,
  timeZone,
  now,
  onStart,
  onOpen,
}: {
  questions: Pick<PracticeQuestionView, "id" | "type" | "text">[];
  attempts: AttemptView[];
  timeZone: string;
  now: Date;
  onStart?: () => void;
  onOpen?: (questionId: string) => void;
}) {
  const facts = attempts.map((a) => ({
    questionId: a.questionId,
    rating: a.rating,
    createdAt: new Date(a.createdAt),
  }));
  const ratings = currentRatings(facts);
  const rows = blisterByType(questions, ratings);
  const weakest = weakestAreas(rows);
  const counts = practiceCounts(
    questions.map((q) => q.id),
    ratings,
  );
  const days = practiceDays(
    facts.map((f) => f.createdAt),
    timeZone,
    now,
  );
  const run = streak(days);
  const reps = days.reduce((n, d) => n + d.count, 0);
  const repsLine = `${repWord(reps)} in the last 8 weeks`;
  const textOf = new Map(questions.map((q) => [q.id, q.text]));

  return (
    <div className="practice-overview">
      <header className="mb-5">
        <h2>Practice</h2>
        <p className="mt-1 text-[var(--color-text-muted)]">
          Rate each answer as you rehearse it. Counts, never a score.
        </p>
        <p className="mt-2 font-extrabold">{nailedLine(counts.nailed, counts.total)}</p>
      </header>

      <section className="card mb-4">
        <div className="grid gap-4">
          {rows.map((row) => (
            <div key={row.type}>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <h3>{TYPE_LABEL[row.type]}</h3>
                <span className="text-sm text-[var(--color-text-muted)]">
                  {nailedLine(row.nailed, row.total)}
                </span>
              </div>
              <div className="blister">
                {row.pills.map((p) => {
                  const label = `${snippet(textOf.get(p.id) ?? "")}: ${RATING_WORD[p.rating ?? "none"]}`;
                  return onOpen ? (
                    <button
                      key={p.id}
                      type="button"
                      className="pill"
                      data-rating={p.rating ?? "none"}
                      aria-label={label}
                      onClick={() => onOpen(p.id)}
                    />
                  ) : (
                    <span
                      key={p.id}
                      className="pill"
                      data-rating={p.rating ?? "none"}
                      role="img"
                      aria-label={label}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <ul className="legend mt-4 flex flex-wrap gap-3 text-sm text-[var(--color-text-muted)]">
          {(["none", "weak", "shaky", "nailed"] as const).map((r) => (
            <li key={r} className="flex items-center gap-1.5">
              <span className="pill" data-swatch={r} aria-hidden="true" />
              {RATING_WORD[r]}
            </li>
          ))}
        </ul>
      </section>

      <section className="card card-pink mb-4">
        <h3>Weakest areas</h3>
        {weakest.length === 0 ? (
          <p className="mt-2">Nothing rated weak or shaky yet.</p>
        ) : (
          <ul className="mt-2 grid gap-1">
            {weakest.map((w) => (
              <li key={w.type}>
                {TYPE_LABEL[w.type]} — {w.weak} weak · {w.shaky} shaky
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card mb-4">
        <h3>Last 8 weeks</h3>
        <div className="heat mt-3" role="img" aria-label={repsLine}>
          {days.map((d) => (
            <span
              key={d.day}
              className="heat-cell"
              data-day={d.day}
              data-level={heatLevel(d.count)}
              title={`${d.day}: ${repWord(d.count)}`}
            />
          ))}
        </div>
        <p className="mt-3 text-sm">
          {run > 0 ? `${run}-day streak` : "No streak yet — rate one answer today to start one."}
          {" · "}
          {repsLine}
        </p>
      </section>

      {onStart ? (
        <button type="button" className="btn btn-primary" onClick={onStart}>
          Start a timed session
        </button>
      ) : null}
    </div>
  );
}
