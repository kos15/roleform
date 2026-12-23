"use client";

import { useState, type ReactNode } from "react";
import type { FigureId } from "@/lib/content/complexity/types";
import { growthAt, growthLabel, type GrowthClass } from "@/lib/domain/complexity";
import {
  appends,
  choiceTree,
  countCalls,
  countWords,
  crossingAt,
  fibTree,
  halvings,
  mergeRounds,
  openCalls,
  pairs,
  placeCalls,
  searchChecks,
  sumSteps,
  timeWords,
  visitedPairs,
  type Call,
} from "@/lib/domain/complexity-figures";

/**
 * F36 — one figure per lesson. Each moves only when the reader moves it
 * (CLAUDE.md §9), says in words what it shows, and marks things with a number
 * or a sign as well as colour.
 */
export function Figure({ id }: { id: FigureId }) {
  const Drawing = FIGURES[id];
  return <Drawing />;
}

const FIGURES: Record<FigureId, () => ReactNode> = {
  loop: LoopFigure,
  crossing: CrossingFigure,
  jump: JumpFigure,
  search: SearchFigure,
  pairs: PairsFigure,
  halving: HalvingFigure,
  merge: MergeFigure,
  tree: TreeFigure,
  stack: StackFigure,
  memo: MemoFigure,
  doubling: DoublingFigure,
  limits: LimitsFigure,
};

/* ------------------------------------------------------------------- parts */

function Frame({ controls, say, children }: { controls: ReactNode; say: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="fig-controls">{controls}</div>
      <div className="fig-box" tabIndex={0} role="group" aria-label="Figure">
        {children}
      </div>
      <p className="fig-say" aria-live="polite">
        {say}
      </p>
    </div>
  );
}

function Range({ label, value, min, max, onChange, shown }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; shown?: string }) {
  return (
    <label className="fig-range">
      <span>
        {label}: <b>{shown ?? value}</b>
      </span>
      <input type="range" min={min} max={max} value={value} aria-valuetext={shown} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/** Back, Next and a slider over moments 0..max. */
function Stepper({ label, k, max, set }: { label: string; k: number; max: number; set: (k: number) => void }) {
  return (
    <>
      <span className="fig-buttons">
        <button type="button" className="btn btn-sm" disabled={k <= 0} onClick={() => set(k - 1)}>
          Back
        </button>
        <button type="button" className="btn btn-sm btn-primary" disabled={k >= max} onClick={() => set(k + 1)}>
          Next
        </button>
      </span>
      <Range label={label} value={k} min={0} max={max} onChange={set} />
    </>
  );
}

function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;

/* ---------------------------------------------------------- 1. counting */

const SUM_VALUES = [4, 1, 7, 3, 5];
const SUM_LINES = ["function total(nums) {", "  let sum = 0;", "  for (const x of nums) {", "    sum += x;", "  }", "  return sum;", "}"];
const SUM_MOMENTS = sumSteps(SUM_VALUES);

function LoopFigure() {
  const [k, setK] = useState(0);
  const now = k === 0 ? null : SUM_MOMENTS[k - 1];
  return (
    <Frame
      controls={<Stepper label="Steps run" k={k} max={SUM_MOMENTS.length} set={setK} />}
      say={
        now
          ? `${many(k, "step")} so far. Line ${now.line} just ran${now.at === null ? "" : `, on item ${now.at + 1} of ${SUM_VALUES.length}`}. The sum is ${now.sum}.${k === SUM_MOMENTS.length ? ` For ${SUM_VALUES.length} items that is 2 × ${SUM_VALUES.length} + 3 steps.` : ""}`
          : "Nothing has run yet. Press Next to run one step."
      }
    >
      <p className="fig-label">nums</p>
      <div className="fig-row">
        {SUM_VALUES.map((v, i) => (
          <span key={i} className="fig-cell" data-on={now?.at === i}>
            {v}
            <small>{now?.at === i ? "▲ x" : i}</small>
          </span>
        ))}
      </div>
      <p className="fig-label">Times each line has run</p>
      <ol className="fig-lines">
        {SUM_LINES.map((text, i) => (
          <li key={i} data-on={now?.line === i + 1}>
            <span aria-hidden>{now?.line === i + 1 ? "▶" : ""}</span>
            <code>{text}</code>
            <b>{now?.tally[i + 1] ? `× ${now.tally[i + 1]}` : ""}</b>
          </li>
        ))}
      </ol>
    </Frame>
  );
}

/* ------------------------------------------------------------- 2. Big-O */

function CrossingFigure() {
  const [c, setC] = useState(20);
  const [n, setN] = useState(10);
  const line = c * n;
  const square = n * n;
  const right = Math.max(2 * crossingAt(c), n, 20);
  const top = right * right;
  const x = (v: number) => 40 + (v / right) * 300;
  const y = (v: number) => 190 - (Math.min(v, top) / top) * 170;
  const curve = (f: (v: number) => number) => Array.from({ length: 41 }, (_, i) => (i * right) / 40).map((v) => `${x(v)},${y(f(v))}`).join(" ");
  return (
    <Frame
      controls={
        <>
          <Range label="Number in front, c" value={c} min={1} max={100} onChange={setC} />
          <Range label="Input size, n" value={n} min={1} max={200} onChange={setN} />
        </>
      }
      say={`At n = ${n}: ${c}n is ${countWords(line)} steps and n² is ${countWords(square)}. ${
        line > square ? `n² is still cheaper, but only until n passes ${c}.` : line === square ? "They are equal here." : `n² now costs more, and always will past n = ${c}.`
      }`}
    >
      <svg viewBox="0 0 360 220" className="fig-chart" role="img" aria-label={`Steps against n for ${c}n and n squared. They cross at n = ${c}.`}>
        <path d="M40 20V190H340" className="fig-axis" />
        <polyline points={curve((v) => c * v)} className="fig-curve fig-curve-on" />
        <polyline points={curve((v) => v * v)} className="fig-curve fig-curve-ref" />
        <path d={`M${x(n)} 20V190`} className="fig-marker" />
        <circle cx={x(n)} cy={y(line)} r="4" className="fig-dot" />
        <rect x={x(n) - 4} y={y(square) - 4} width="8" height="8" className="fig-dot-ref" />
        <circle cx={x(crossingAt(c))} cy={y(c * c)} r="7" className="fig-ring" />
        <text x="44" y="16">steps, up to {countWords(top)}</text>
        <text x="340" y="206" textAnchor="end">n, up to {right}</text>
        <text x={x(crossingAt(c))} y="206" textAnchor="middle">cross at {c}</text>
      </svg>
      <p className="fig-legend">
        <span>
          <i className="fig-key fig-key-on" /> solid line, round dot: {c}n
        </span>
        <span>
          <i className="fig-key fig-key-ref" /> dashed line, square dot: n²
        </span>
      </p>
    </Frame>
  );
}

/* ---------------------------------------------------------- 3. constant */

const BOXES = [31, 8, 52, 17, 44, 3, 29, 60, 12, 75, 26, 9];

function JumpFigure() {
  const [at, setAt] = useState(7);
  const row = (walk: boolean) => (
    <div className="fig-row">
      {BOXES.map((v, i) => {
        const touched = walk ? i <= at : i === at;
        return (
          <button key={i} type="button" className="fig-cell" data-on={touched} aria-pressed={i === at} aria-label={`Ask for index ${i}`} onClick={() => setAt(i)}>
            {v}
            <small>{touched ? `step ${walk ? i + 1 : 1}` : i}</small>
          </button>
        );
      })}
    </div>
  );
  return (
    <Frame
      controls={<Range label="Index wanted" value={at} min={0} max={BOXES.length - 1} onChange={setAt} />}
      say={`Index ${at} holds ${BOXES[at]}. Jumping there takes 1 step. Walking there from the front takes ${many(at + 1, "step")}.`}
    >
      <p className="fig-label">Jump by index: O(1)</p>
      {row(false)}
      <p className="fig-label">Walk from the front: O(n)</p>
      {row(true)}
    </Frame>
  );
}

/* ----------------------------------------------------- 4. best and worst */

const SEARCHED = [14, 3, 27, 8, 41, 19, 5, 33, 22, 11];

function SearchFigure() {
  /** SEARCHED.length means the value isn't in the list. */
  const [place, setPlace] = useState(4);
  const at = place < SEARCHED.length ? place : null;
  const checks = searchChecks(SEARCHED.length, at);
  const kind = at === 0 ? "This is the best case." : at === null || at === SEARCHED.length - 1 ? "This is the worst case." : "This is somewhere in between.";
  return (
    <Frame
      controls={
        <>
          <Range label="Where the target is" value={place} min={0} max={SEARCHED.length} onChange={setPlace} shown={at === null ? "not in the list" : `index ${at}`} />
          <button type="button" className="btn btn-sm" aria-pressed={at === null} onClick={() => setPlace(SEARCHED.length)}>
            Not in the list
          </button>
        </>
      }
      say={`${at === null ? "The target is not there, so every item is checked" : `The target ${SEARCHED[at]} is at index ${at}`}: ${many(checks, "check")} out of ${SEARCHED.length}. ${kind}`}
    >
      <div className="fig-row">
        {SEARCHED.map((v, i) => (
          <button key={i} type="button" className="fig-cell" data-on={i < checks} data-found={i === at} aria-label={`Put the target at index ${i}`} aria-pressed={i === at} onClick={() => setPlace(i)}>
            {v}
            <small>{i === at ? "found" : i < checks ? `✗ ${i + 1}` : "–"}</small>
          </button>
        ))}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------- 5. nested loops */

function PairsFigure() {
  const [n, setN] = useState(6);
  const [k, setK] = useState(4);
  const done = Math.min(k, pairs(n));
  const visited = visitedPairs(n, done);
  const order = new Map(visited.map(([i, j], at) => [`${i},${j}`, at + 1]));
  const last = visited.at(-1);
  const items = Array.from({ length: n }, (_, i) => i);
  return (
    <Frame
      controls={
        <>
          <Range label="Items, n" value={n} min={3} max={10} onChange={setN} />
          <Stepper label="Pairs checked" k={done} max={pairs(n)} set={setK} />
        </>
      }
      say={`${last ? `Now i = ${last[0]} and j = ${last[1]}. ` : ""}${done} of ${many(pairs(n), "pair")} checked. For ${n} items that is ${n} × ${n - 1} / 2. The whole grid has n² = ${n * n} squares, and the loops use just under half.`}
    >
      <table className="fig-grid">
        <caption>Rows are i, columns are j</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">i and j</span>
            </th>
            {items.map((j) => (
              <th key={j} scope="col">
                {j}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i}>
              <th scope="row">{i}</th>
              {items.map((j) => {
                const at = order.get(`${i},${j}`);
                return (
                  <td key={j}>
                    {j <= i ? (
                      <span className="fig-skip">
                        <span aria-hidden>·</span>
                        <span className="sr-only">not visited</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="fig-cell fig-square"
                        data-on={at !== undefined}
                        data-found={at === done && at !== undefined}
                        aria-label={`Fill up to i ${i}, j ${j}${at ? ", checked" : ""}`}
                        onClick={() => setK(visitedPairs(n, pairs(n)).findIndex(([a, b]) => a === i && b === j) + 1)}
                      >
                        {at ?? ""}
                      </button>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Frame>
  );
}

/* ------------------------------------------------------------ 6. halving */

function HalvingFigure() {
  const [power, setPower] = useState(4);
  const [k, setK] = useState(2);
  const n = 2 ** power;
  const sizes = halvings(n);
  const done = Math.min(k, sizes.length - 1);
  return (
    <Frame
      controls={
        <>
          <Range label="Items to start with" value={power} min={2} max={20} onChange={setPower} shown={n.toLocaleString("en-US")} />
          <Stepper label="Halvings done" k={done} max={sizes.length - 1} set={setK} />
        </>
      }
      say={`${many(done, "halving")}: ${sizes[done].toLocaleString("en-US")} left out of ${n.toLocaleString("en-US")}. It takes ${many(sizes.length - 1, "halving")} to reach 1, while checking one by one could take ${n.toLocaleString("en-US")} looks.`}
    >
      <ol className="fig-bars">
        {sizes.slice(0, done + 1).map((size, i) => (
          <li key={i}>
            <span className="fig-bar-name">{i === 0 ? "start" : `halving ${i}`}</span>
            <span className="fig-track">
              <span className="fig-bar" data-on={i === done} style={{ width: `${Math.max(1, (size / n) * 100)}%` }} />
            </span>
            <span className="fig-bar-value">{size.toLocaleString("en-US")}</span>
          </li>
        ))}
      </ol>
    </Frame>
  );
}

/* --------------------------------------------------------- 7. merge sort */

const SHUFFLED = [11, 3, 14, 7, 1, 16, 9, 5, 12, 2, 15, 8, 4, 13, 6, 10];

function MergeFigure() {
  const [n, setN] = useState(8);
  const [k, setK] = useState(1);
  const rows = mergeRounds(SHUFFLED.slice(0, n));
  const rounds = rows.length - 1;
  const done = Math.min(k, rounds);
  return (
    <Frame
      controls={
        <>
          <Choice label="Items" value={n} options={[[4, "4 items"], [8, "8 items"], [16, "16 items"]]} onChange={setN} />
          <Stepper label="Rounds of merging" k={done} max={rounds} set={setK} />
        </>
      }
      say={`${done === 0 ? "Split into single items, each already sorted." : `After ${many(done, "round")}, the sorted runs hold ${rows[done][0].length} items each.`} Work so far: ${done} × ${n} = ${done * n} items handled. The full sort is ${rounds} × ${n} = ${rounds * n}.`}
    >
      {rows.slice(0, done + 1).map((runs, round) => (
        <div key={round} className="fig-round">
          <p className="fig-label">{round === 0 ? "Start" : `Round ${round}: ${n} items handled`}</p>
          <div className="fig-row">
            {runs.map((run, i) => (
              <span key={i} className="fig-run" data-on={round === done && round > 0}>
                {run.map((v) => (
                  <span key={v}>{v}</span>
                ))}
              </span>
            ))}
          </div>
        </div>
      ))}
    </Frame>
  );
}

/* ---------------------------------------------------------- the call trees */

/** `fresh` is the row drawn with the heavy ring; saved calls are dashed squares with a word under them. */
function CallTree({ root, fresh, label }: { root: Call; fresh?: number; label: string }) {
  const { nodes, leaves, depth } = placeCalls(root);
  const width = Math.max(leaves * 32, 120);
  const height = depth * 54 + 44;
  const x = (v: number) => (width - leaves * 32) / 2 + 16 + v * 32;
  const y = (d: number) => 18 + d * 54;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="fig-tree" role="img" aria-label={label}>
      {nodes.map((n) => (n.parent === null ? null : <path key={n.id} d={`M${x(nodes[n.parent].x)} ${y(n.depth - 1)}L${x(n.x)} ${y(n.depth)}`} className="fig-axis" />))}
      {nodes.map((n) => (
        <g key={n.id} data-on={n.depth === fresh} data-saved={n.call.saved}>
          {n.call.saved ? <rect x={x(n.x) - 12} y={y(n.depth) - 12} width="24" height="24" rx="4" /> : <circle cx={x(n.x)} cy={y(n.depth)} r="13" />}
          <text x={x(n.x)} y={y(n.depth) + 4} textAnchor="middle">
            {n.call.label}
          </text>
          {n.call.saved ? (
            <text x={x(n.x)} y={y(n.depth) + 24} textAnchor="middle" className="fig-note">
              memo
            </text>
          ) : null}
        </g>
      ))}
    </svg>
  );
}

/* ---------------------------------------------------------- 8. branching */

const CHOICES = [3, 5, 2, 4, 1];

function TreeFigure() {
  const [d, setD] = useState(2);
  return (
    <Frame
      controls={<Stepper label="Numbers decided" k={d} max={CHOICES.length} set={setD} />}
      say={`${d === 0 ? "No number decided yet: 1 call." : `${many(d, "number")} decided: ${many(2 ** d, "call")} on the bottom row, ${2 ** (d + 1) - 1} in all.`} ${d < CHOICES.length ? `Deciding ${CHOICES[d]} next would double the bottom row.` : "Each new number doubled the row."}`}
    >
      <p className="fig-label">
        Numbers: {CHOICES.map((v, i) => (i < d ? `[${v}]` : v)).join(" ")}. Each circle is a call with its sum so far. Left leaves the number out, right takes it.
      </p>
      <CallTree root={choiceTree(CHOICES, d)} fresh={d} label={`A tree of calls ${d} levels deep with ${2 ** d} calls on the bottom row.`} />
    </Frame>
  );
}

/* -------------------------------------------------------------- 9. space */

const STACKED = [3, 1, 4, 1, 5];

function StackFigure() {
  const [t, setT] = useState(3);
  const n = STACKED.length;
  const open = openCalls(n, t);
  const returning = t > n + 1;
  /** What sumFrom(i) gives back. */
  const value = (i: number) => STACKED.slice(i).reduce((a, b) => a + b, 0);
  return (
    <Frame
      controls={<Stepper label="Moment" k={t} max={2 * (n + 1)} set={setT} />}
      say={`${
        t === 0
          ? "No call is open yet."
          : returning
            ? `sumFrom(${open}) has returned ${value(open)} and given its memory back. ${many(open, "call")} still open.`
            : `sumFrom(${open - 1}) was just called. ${many(open, "call")} open, so ${many(open, "frame")} of memory.`
      } The most at once is ${n + 1}: that grows with n, so this is O(n) space.`}
    >
      <p className="fig-label">
        sumFrom(i) adds nums[i] to sumFrom(i + 1). nums = [{STACKED.join(", ")}]
      </p>
      <ol className="fig-stack" aria-label="Call stack, newest on top">
        {Array.from({ length: n + 1 }, (_, i) => n - i).map((i) => {
          const isOpen = i < open;
          return (
            <li key={i} data-open={isOpen} data-on={isOpen && i === open - 1}>
              <code>sumFrom({i})</code>
              <span>{isOpen ? (i === open - 1 ? "▶ running" : "waiting") : returning ? `returned ${value(i)}` : "not called"}</span>
            </li>
          );
        })}
      </ol>
    </Frame>
  );
}

/* ------------------------------------------------------- 10. remembering */

function MemoFigure() {
  const [n, setN] = useState(5);
  const [memo, setMemo] = useState<"off" | "on">("off");
  const tree = fibTree(n, memo === "on");
  const plain = countCalls(fibTree(n, false));
  const kept = fibTree(n, true);
  return (
    <Frame
      controls={
        <>
          <Choice label="Memo" value={memo} options={[["off", "Memo off"], ["on", "Memo on"]]} onChange={setMemo} />
          <Range label="Which Fibonacci number, n" value={n} min={2} max={7} onChange={setN} />
        </>
      }
      say={`fib(${n}) without a memo makes ${many(plain, "call")}. With one it makes ${countCalls(kept)}, and ${countCalls(kept, (c) => c.saved)} of them are answered from the memo. Showing memo ${memo}.`}
    >
      <CallTree root={tree} label={`The calls made by fib(${n}) with the memo ${memo}: ${countCalls(tree)} calls.`} />
    </Frame>
  );
}

/* ----------------------------------------------------------- 11. doubling */

function DoublingFigure() {
  const [n, setN] = useState(5);
  const now = appends(n);
  const max = 33;
  /* Scaled to the costliest push so far, so the early copies are visible too. */
  const tallest = Math.max(8, ...now.costs);
  return (
    <Frame
      controls={
        <>
          <span className="fig-buttons">
            <button type="button" className="btn btn-sm" disabled={n <= 0} onClick={() => setN(n - 1)}>
              Undo
            </button>
            <button type="button" className="btn btn-sm btn-primary" disabled={n >= max} onClick={() => setN(n + 1)}>
              Push one
            </button>
          </span>
          <Range label="Items pushed" value={n} min={0} max={max} onChange={setN} />
        </>
      }
      say={`${many(n, "item")} in ${many(now.capacity, "slot")}. ${now.copied > 0 ? `The last push found the row full and copied ${many(now.copied, "item")}.` : "The last push copied nothing."} ${many(now.copiedInAll, "copy", "copies")} in all, which is under 2 for each push.`}
    >
      <p className="fig-label">The row ({now.capacity} slots, numbered ones are full)</p>
      <div className="fig-slots">
        {Array.from({ length: now.capacity }, (_, i) => (
          <span key={i} className="fig-slot" data-full={i < n} data-on={i === n - 1}>
            {i < n ? i + 1 : ""}
          </span>
        ))}
      </div>
      <p className="fig-label">Cost of each push (tall bars copied the row)</p>
      <svg viewBox={`0 0 ${max * 10} 90`} className="fig-chart" role="img" aria-label={`Cost of each of ${n} pushes. Most cost 1; a few cost more because the row was copied.`}>
        <path d={`M0 75H${max * 10}`} className="fig-axis" />
        {now.costs.map((cost, i) => {
          const h = Math.max(3, (cost / tallest) * 70);
          return <rect key={i} x={i * 10 + 1} y={75 - h} width="8" height={h} className={i === n - 1 ? "fig-dot" : "fig-dot-ref"} />;
        })}
        <text x="0" y="87">push 1</text>
        <text x={max * 10} y="87" textAnchor="end">push {max}</text>
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------ 12. limits */

const SIZES = [10, 20, 30, 100, 1000, 10_000, 100_000, 1_000_000];
const CLASSES: GrowthClass[] = ["log n", "n", "n log n", "n^2", "2^n"];

function LimitsFigure() {
  const [at, setAt] = useState(3);
  const n = SIZES[at];
  const rows = CLASSES.map((cls) => ({ cls, steps: Math.ceil(growthAt(cls, n)) }));
  return (
    <Frame
      controls={<Range label="Input size, n" value={at} min={0} max={SIZES.length - 1} onChange={setAt} shown={n.toLocaleString("en-US")} />}
      say={`At n = ${n.toLocaleString("en-US")}, the time for O(n²) is ${timeWords(n * n)}. For O(n log n) it is ${timeWords(n * Math.log2(n))}. This assumes about a hundred million steps a second.`}
    >
      <ol className="fig-bars">
        {rows.map(({ cls, steps }) => (
          <li key={cls}>
            <span className="fig-bar-name">{growthLabel(cls)}</span>
            <span className="fig-track">
              {/* A log scale, or nothing but the last bar would show. */}
              <span className="fig-bar" data-on={steps / 1e8 >= 1} style={{ width: `${Math.min(100, Math.max(2, (Math.log10(steps) / 15) * 100))}%` }} />
            </span>
            <span className="fig-bar-value">
              {countWords(steps)} steps, {timeWords(steps)}
              {steps / 1e8 >= 1 ? " (slow)" : ""}
            </span>
          </li>
        ))}
      </ol>
      <p className="fig-label">Each bar is on a scale where ten times the steps is one notch longer.</p>
    </Frame>
  );
}
