import { checkpointsFor, type PracticeRating } from "@/lib/domain/practice";
import type { PracticeQuestionView } from "./types";

const RATINGS: { key: PracticeRating; label: string }[] = [
  { key: "weak", label: "Weak" },
  { key: "shaky", label: "Shaky" },
  { key: "nailed", label: "Nailed" },
];

/** The framework behind a Grill question, the member's own three ticks, and how it felt (F34). */
export function RevealPanel({
  question,
  ticks,
  onTick,
  rating,
  onRate,
  saving,
}: {
  question: PracticeQuestionView;
  ticks: boolean[];
  onTick: (i: number) => void;
  rating: PracticeRating | null;
  onRate: (r: PracticeRating) => void;
  saving?: boolean;
}) {
  const points = checkpointsFor(question).points;
  return (
    <div className="mt-4 space-y-4">
      <div>
        <p className="eyebrow mb-1.5">Why they ask</p>
        <p className="text-[var(--color-text-muted)]">{question.whyTheyAsk}</p>
      </div>

      <div>
        <p className="eyebrow mb-1.5">Answer framework</p>
        <ol className="space-y-2">
          {question.frame.map((point, n) => (
            <li key={n} className="flex gap-3">
              <span className="mt-2 h-2 w-2 shrink-0 rounded-[var(--radius-pill)] bg-[var(--color-accent-500)]" />
              <span>{point}</span>
            </li>
          ))}
        </ol>
      </div>

      {question.type === "gap" ? (
        <p className="note">Position honestly: what you lean on instead, and what you&rsquo;re doing about it.</p>
      ) : (
        <div>
          {/* N2: never empty for a non-gap question. */}
          <p className="eyebrow mb-1.5">Pull from</p>
          <ul className="space-y-1.5">
            {question.evidence.map((text, n) => (
              <li key={n} className="flex gap-3">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-[var(--radius-pill)] bg-[var(--color-sage-500)]" />
                <span className="text-[var(--color-text-muted)]">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {question.followUps.length > 0 ? (
        <div>
          <p className="eyebrow mb-1.5">They&apos;ll push on</p>
          <ul className="space-y-1.5">
            {question.followUps.map((f, n) => (
              <li key={n}>{f}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {question.redFlag ? (
        <div>
          <p className="eyebrow mb-1.5">Red flag</p>
          <p className="text-[var(--color-text-muted)]">{question.redFlag}</p>
        </div>
      ) : null}

      <fieldset>
        <legend className="eyebrow mb-1.5">Did your answer…</legend>
        <div className="space-y-2">
          {points.map((point, i) => (
            <label key={i} className="flex items-start gap-3">
              <input type="checkbox" checked={ticks[i] ?? false} onChange={() => onTick(i)} className="mt-1" />
              <span>{point}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <p className="eyebrow mb-1.5">How did that feel?</p>
        <div className="seg" role="group" aria-label="How did that feel?">
          {RATINGS.map((r) => (
            <button
              key={r.key}
              type="button"
              aria-pressed={rating === r.key}
              disabled={saving}
              onClick={() => onRate(r.key)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
