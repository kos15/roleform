"use client";

import { useState } from "react";
import type { CheckQuestion } from "@/lib/content/complexity/types";

/** F36 — a few questions at the end of a lesson. Nothing is stored or scored. */
export function Check({ questions }: { questions: CheckQuestion[] }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  return (
    <ol className="m-0 grid list-none gap-6 p-0">
      {questions.map((q, i) => {
        const mine = picked[i];
        return (
          <li key={q.q}>
            <p className="mb-2.5 font-medium" id={`check-${i}`}>
              {i + 1}. {q.q}
            </p>
            <div className="flex flex-col items-start gap-2" role="group" aria-labelledby={`check-${i}`}>
              {q.options.map((option, at) => (
                <button key={option} type="button" className="lesson-option" aria-pressed={mine === at} onClick={() => setPicked({ ...picked, [i]: at })}>
                  <span aria-hidden>{mine !== at ? "○" : at === q.answer ? "✓" : "✗"}</span>
                  {option}
                </button>
              ))}
            </div>
            <div aria-live="polite">
              {mine === undefined ? null : (
                <p className="mb-0 mt-2.5 text-sm text-[var(--color-text-muted)]">
                  <b className="text-[var(--color-text)]">{mine === q.answer ? "Right. " : `Not quite. The answer is ${q.options[q.answer]}. `}</b>
                  {q.why}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
