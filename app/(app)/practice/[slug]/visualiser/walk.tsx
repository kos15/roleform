"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from "lucide-react";
import type { Trace } from "@/lib/domain/trace";
import { changedSince, lineTallies, peakCells, stepsBefore, structuresOf, textOf } from "@/lib/domain/trace-view";
import { Structures } from "./structures";

/** F36 — one test, a step at a time: what the code holds, how many steps it took, and how much it keeps. */
export function WalkView({ trace, note, code, at, onAt }: { trace: Trace; note: string | null; code: string; at: number; onAt: (at: number) => void }) {
  const last = trace.steps.length - 1;
  const step = trace.steps[Math.min(at, last)];
  const slider = useRef<HTMLInputElement>(null);
  const changed = useMemo(() => changedSince(trace.steps[at - 1] ?? null, step), [trace, at, step]);
  const all = useMemo(() => structuresOf(step, trace.pointers, changed), [step, trace, changed]);
  const heap = useMemo(() => new Map(step.heap.map((c) => [c.id, c])), [step]);
  const lines = code.split("\n");

  // The arrow keys walk from the start, without a click first.
  useEffect(() => slider.current?.focus({ preventScroll: true }), []);

  const to = (n: number) => onAt(Math.max(0, Math.min(last, n)));
  return (
    <>
      <div className="viz-stepper">
        <span className="viz-buttons">
          <button type="button" className="icon-btn" aria-label="First step" title="First step" disabled={at === 0} onClick={() => to(0)}>
            <ChevronFirst className="lucide h-5 w-5" aria-hidden />
          </button>
          <button type="button" className="btn btn-sm" disabled={at === 0} onClick={() => to(at - 1)}>
            <ChevronLeft className="lucide h-4 w-4" aria-hidden /> Back
          </button>
          <button type="button" className="btn btn-sm btn-primary" disabled={at === last} onClick={() => to(at + 1)}>
            Next <ChevronRight className="lucide h-4 w-4" aria-hidden />
          </button>
          <button type="button" className="icon-btn" aria-label="Last step" title="Last step" disabled={at === last} onClick={() => to(last)}>
            <ChevronLast className="lucide h-5 w-5" aria-hidden />
          </button>
        </span>
        <label className="viz-range">
          <span>
            Step {at + 1} of {trace.steps.length}
          </span>
          <input ref={slider} type="range" min={0} max={last} value={at} aria-label="Step" aria-valuetext={`Step ${at + 1} of ${trace.steps.length}`} onChange={(e) => to(Number(e.target.value))} />
        </label>
        <Strip lines={lines} line={step.line} />
      </div>

      <div className="viz-body">
        <p className="viz-now" aria-live="polite">
          {step.line > 0 ? (
            <>
              Runs next: line {step.line} <code>{lines[step.line - 1]?.trim()}</code>
            </>
          ) : (
            "The call has returned."
          )}
        </p>
        {note && at === last ? <p className="note">{note}</p> : null}

        <div className="viz-split">
          <Structures all={all} />
          <div className="viz-side">
            <Costs trace={trace} at={at} lines={lines} />
            <section>
              <h3>{step.line > 0 ? "Open calls" : "Result"}</h3>
              <ol className="viz-frames">
                {[...step.frames].reverse().map((f, k) => {
                  const i = step.frames.length - 1 - k;
                  return (
                    <li key={i} data-on={k === 0 || undefined}>
                      <code>{f.name}</code>
                      <dl className="viz-pairs">
                        {f.vars.map(([name, v]) => (
                          <div key={name} data-changed={changed.has(`v${i}.${name}`) || undefined}>
                            <dt>{name}</dt>
                            <dd>{textOf(v, heap)}</dd>
                          </div>
                        ))}
                      </dl>
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}

/** Phones have no room for the editor beside this, so three lines of it come along. */
function Strip({ lines, line }: { lines: string[]; line: number }) {
  if (line < 1) return null;
  const from = Math.max(0, Math.min(line - 2, lines.length - 3));
  return (
    <ol className="viz-strip" start={from + 1} aria-hidden="true">
      {lines.slice(from, from + 3).map((text, i) => (
        <li key={i} data-on={from + i + 1 === line || undefined}>
          <span>{from + i + 1}</span>
          <code>{text}</code>
        </li>
      ))}
    </ol>
  );
}

const H = 44;

/** Time and space so far. The curve is memory over the whole walk; the upright line is now. */
function Costs({ trace, at, lines }: { trace: Trace; at: number; lines: string[] }) {
  const title = useId();
  const { steps } = trace;
  const spent = lineTallies(steps, at);
  const most = Math.max(1, ...spent.map((l) => l.steps));
  const peak = Math.max(1, peakCells(steps, steps.length - 1));
  const x = (i: number) => (steps.length > 1 ? (i / (steps.length - 1)) * 240 : 0);
  const y = (cells: number) => H - 2 - (cells / peak) * (H - 6);
  const path = steps.map((s, i) => `${i === 0 ? "M" : "H"}${i === 0 ? `0 ${y(s.cells)}` : `${x(i)}V${y(s.cells)}`}`).join("");
  return (
    <>
      <section>
        <h3>Time</h3>
        <p className="viz-figure-line">
          <b>{stepsBefore(steps[at]).toLocaleString("en")}</b> steps so far
        </p>
        {spent.length > 0 ? (
          <ol className="viz-bars" aria-label="Steps by line">
            {spent.map((l) => (
              <li key={l.line} title={lines[l.line - 1]?.trim()}>
                <span>line {l.line}</span>
                <i style={{ width: `${(l.steps / most) * 100}%` }} />
                <b>{l.steps.toLocaleString("en")}</b>
              </li>
            ))}
          </ol>
        ) : null}
      </section>
      <section>
        <h3>Space</h3>
        <p className="viz-figure-line">
          <b>{steps[at].cells.toLocaleString("en")}</b> cells now, <b>{peakCells(steps, at).toLocaleString("en")}</b> at most so far
        </p>
        <svg className="viz-spark" viewBox={`0 0 240 ${H}`} preserveAspectRatio="none" role="img" aria-labelledby={title}>
          <title id={title}>{`Memory over the walk: at most ${peak} cells`}</title>
          <path d={path} vectorEffect="non-scaling-stroke" />
          <line x1={x(at)} x2={x(at)} y1={0} y2={H} vectorEffect="non-scaling-stroke" />
        </svg>
      </section>
    </>
  );
}
