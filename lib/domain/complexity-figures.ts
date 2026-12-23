import { growthAt, type GrowthClass } from "./complexity";

/** F36 — the maths behind the lesson figures, and the curve drawn beside measured points. Pure (CLAUDE.md §10). */

/** n, halved and rounded down until one is left. */
export function halvings(n: number): number[] {
  const out = [n];
  while (out[out.length - 1] > 1) out.push(Math.floor(out[out.length - 1] / 2));
  return out;
}

/** How many pairs n items make. */
export const pairs = (n: number): number => (n * (n - 1)) / 2;

/** The first k pairs, in the order two nested loops visit them. */
export function visitedPairs(n: number, k: number): [i: number, j: number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (out.length < k) out.push([i, j]);
  return out;
}

export interface LoopMoment {
  /** The line of the sum that just ran, from 1. */
  line: number;
  /** The item the loop is on, or null before and after. */
  at: number | null;
  sum: number;
  /** Times each line has run so far, by line number. */
  tally: Record<number, number>;
}

/** Lesson one's sum, one step at a time, counted the way the visualiser counts. */
export function sumSteps(values: number[]): LoopMoment[] {
  const out: LoopMoment[] = [];
  const tally: Record<number, number> = {};
  let sum = 0;
  const run = (line: number, at: number | null) => {
    tally[line] = (tally[line] ?? 0) + 1;
    out.push({ line, at, sum, tally: { ...tally } });
  };
  run(2, null);
  values.forEach((x, i) => {
    run(3, i);
    sum += x;
    run(4, i);
  });
  run(3, null);
  run(6, null);
  return out;
}

/** Checks a front-to-back search makes. `at` is where the target is, or null when it isn't there. */
export const searchChecks = (n: number, at: number | null): number => (at === null ? n : at + 1);

/** Merge sort from the bottom up: row k holds the sorted runs after k rounds of merging. */
export function mergeRounds(values: number[]): number[][][] {
  const rows = [values.map((v) => [v])];
  while (rows[rows.length - 1].length > 1) {
    const last = rows[rows.length - 1];
    const next: number[][] = [];
    for (let i = 0; i < last.length; i += 2) next.push([...last[i], ...(last[i + 1] ?? [])].sort((a, b) => a - b));
    rows.push(next);
  }
  return rows;
}

export interface Call {
  label: string;
  /** Answered from the memo: no calls of its own. */
  saved: boolean;
  calls: Call[];
}

/** Every take-or-leave choice over the first `depth` numbers, each call labelled with its sum so far. */
export function choiceTree(numbers: number[], depth: number, i = 0, sum = 0): Call {
  const calls = i < depth ? [choiceTree(numbers, depth, i + 1, sum), choiceTree(numbers, depth, i + 1, sum + numbers[i])] : [];
  return { label: String(sum), saved: false, calls };
}

/** The calls fib(n) makes, with or without a memo. */
export function fibTree(n: number, memo: boolean): Call {
  const known = new Set<number>();
  const go = (k: number): Call => {
    if (k < 2) return { label: String(k), saved: false, calls: [] };
    if (memo && known.has(k)) return { label: String(k), saved: true, calls: [] };
    const calls = [go(k - 1), go(k - 2)];
    known.add(k);
    return { label: String(k), saved: false, calls };
  };
  return go(n);
}

export const countCalls = (c: Call, of: (c: Call) => boolean = () => true): number => (of(c) ? 1 : 0) + c.calls.reduce((t, x) => t + countCalls(x, of), 0);

export interface PlacedCall {
  id: number;
  parent: number | null;
  call: Call;
  /** In leaf widths from the left. */
  x: number;
  depth: number;
}

/** Leaves side by side, each parent over the middle of its calls. */
export function placeCalls(root: Call): { nodes: PlacedCall[]; leaves: number; depth: number } {
  const nodes: PlacedCall[] = [];
  let leaves = 0;
  let deepest = 0;
  const place = (call: Call, depth: number, parent: number | null): number => {
    const id = nodes.length;
    const node = { id, parent, call, x: 0, depth };
    nodes.push(node);
    deepest = Math.max(deepest, depth);
    const xs = call.calls.map((c) => place(c, depth + 1, id));
    node.x = xs.length === 0 ? leaves++ : (xs[0] + xs[xs.length - 1]) / 2;
    return node.x;
  };
  place(root, 0, null);
  return { nodes, leaves, depth: deepest };
}

/**
 * Calls open after `t` moments of summing `n` items by recursion: n + 1 calls
 * open one by one, then return one by one. Time runs from 0 to 2(n + 1).
 */
export const openCalls = (n: number, t: number): number => (t <= n + 1 ? t : 2 * (n + 1) - t);

export interface Appends {
  capacity: number;
  /** Items copied by the latest append. */
  copied: number;
  copiedInAll: number;
  /** What each append cost: one to write, plus one per item copied. */
  costs: number[];
}

/** A row that doubles when full, after `n` appends to a row of one slot. */
export function appends(n: number): Appends {
  let capacity = 1;
  let copied = 0;
  let copiedInAll = 0;
  const costs: number[] = [];
  for (let used = 0; used < n; used++) {
    copied = 0;
    if (used === capacity) {
      copied = used;
      capacity *= 2;
      copiedInAll += used;
    }
    costs.push(1 + copied);
  }
  return { capacity, copied, copiedInAll, costs };
}

/** Where c × n and n² are equal. Past it, n² is always more. */
export const crossingAt = (c: number): number => c;

/** A rough sense of scale: about this many simple steps a second. */
export const STEPS_PER_SECOND = 1e8;

export function timeWords(steps: number): string {
  const s = steps / STEPS_PER_SECOND;
  if (s < 0.001) return "instant";
  if (s < 1) return "under a second";
  if (s < 60) return `about ${Math.round(s)} seconds`;
  if (s < 3600) return `about ${Math.round(s / 60)} minutes`;
  if (s < 86400) return `about ${Math.round(s / 3600)} hours`;
  if (s < 3.15e7) return `about ${Math.round(s / 86400)} days`;
  if (s < 3.15e9) return `about ${Math.round(s / 3.15e7)} years`;
  return "longer than a lifetime";
}

/** 1234567 → "1,234,567"; anything from 10^15 up is put in words. */
export function countWords(steps: number): string {
  if (!(steps < 1e15)) return "over a thousand million million";
  return Math.round(steps).toLocaleString("en-US");
}

/**
 * The curve of a class through measured points: a + b × f(n), neither below
 * zero, by least squares.
 */
export function curveThrough(points: { n: number; y: number }[], cls: GrowthClass): (n: number) => number {
  const f = (n: number) => (cls === "1" ? 0 : growthAt(cls, n));
  const mean = (xs: number[]) => xs.reduce((t, x) => t + x, 0) / Math.max(1, xs.length);
  const mf = mean(points.map((p) => f(p.n)));
  const my = mean(points.map((p) => p.y));
  const spread = points.reduce((t, p) => t + (f(p.n) - mf) ** 2, 0);
  let b = spread === 0 ? 0 : points.reduce((t, p) => t + (f(p.n) - mf) * (p.y - my), 0) / spread;
  b = Math.max(0, b);
  let a = my - b * mf;
  if (a < 0) {
    a = 0;
    b = points.reduce((t, p) => t + f(p.n) * p.y, 0) / points.reduce((t, p) => t + f(p.n) ** 2, 0);
  }
  return (n) => a + b * f(n);
}
