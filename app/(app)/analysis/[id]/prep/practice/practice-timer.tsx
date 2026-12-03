import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui";
import { formatClock, TIMER_PRESETS } from "@/lib/domain/practice";

const R = 44;
const C = 2 * Math.PI * R;

/** The sticky countdown beside the Grill, plus the last few grades (F34). */
export function PracticeTimer({
  total,
  left,
  running,
  onStart,
  onReset,
  onPreset,
  recent,
  onOpenRecent,
}: {
  total: number;
  left: number;
  running: boolean;
  onStart: () => void;
  onReset: () => void;
  onPreset: (s: number) => void;
  recent: { attemptId: string; snippet: string; met: number }[];
  onOpenRecent?: (attemptId: string) => void;
}) {
  const ratio = total > 0 ? Math.min(1, Math.max(0, left / total)) : 0;
  return (
    <aside className="practice-aside card">
      <div className="flex items-center justify-center">
        <div className="relative h-[120px] w-[120px]">
          <svg className="timer-ring h-full w-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
            <circle className="track" cx="50" cy="50" r={R} fill="none" strokeWidth="8" />
            <circle
              className="fill"
              cx="50"
              cy="50"
              r={R}
              fill="none"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - ratio)}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-extrabold tabular-nums" role="timer">
            {formatClock(left)}
          </span>
        </div>
      </div>

      <div className="mt-3 flex justify-center gap-2">
        <Button type="button" size="sm" onClick={onStart}>
          {running ? "Pause" : "Start"}
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={onReset}>
          <RotateCcw className="lucide h-4 w-4" strokeWidth={2.25} />
          Reset
        </Button>
      </div>

      <div className="seg mt-3" role="group" aria-label="Timer length">
        {TIMER_PRESETS.map((s) => (
          <button key={s} type="button" aria-pressed={total === s} onClick={() => onPreset(s)}>
            {s / 60} min
          </button>
        ))}
      </div>

      <div className="mt-4">
        <p className="eyebrow mb-1.5">Recent grades</p>
        {recent.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">None yet.</p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {recent.map((r) => (
              <li key={r.attemptId} className="flex items-baseline justify-between gap-2">
                {onOpenRecent ? (
                  <button type="button" className="text-left underline" onClick={() => onOpenRecent(r.attemptId)}>
                    {r.snippet}
                  </button>
                ) : (
                  <span>{r.snippet}</span>
                )}
                <span className="shrink-0 text-[var(--color-text-muted)]">{`${r.met} of 3`}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
