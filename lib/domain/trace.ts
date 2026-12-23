import { z } from "zod";
import { fitGrowth, type GrowthClass } from "./complexity";

/**
 * F36 — what the visualiser's traced programs report, and how it is read.
 *
 * The same records in all four languages, one per line, after U+001E:
 *   T a step: [line, steps so far, memory cells, frames, heap]
 *   G totals: [steps, peak cells, { line: steps }] (the last one wins)
 *   U the names of calls whose cost we don't know
 *   P pairs of [array, index variable] seen in the code
 *   X the walk was cut short, L the file didn't load, E it threw
 *
 * The cost model: a statement run is one step, a loop header is one per check,
 * and a built-in that walks or makes k items is k more. Memory is cells: one
 * per call that is open, per variable, and per value held. The arguments the
 * caller passed in are the input, and are not counted. Pure (CLAUDE.md §10).
 */
const Value = z.union([
  z.object({ k: z.enum(["num", "str", "bool", "nil"]), v: z.string() }),
  z.object({ k: z.literal("ref"), id: z.number() }),
]);
export type TraceValue = z.infer<typeof Value>;

const Cell = z.intersection(
  z.object({ id: z.number(), more: z.number() }),
  z.discriminatedUnion("shape", [
    z.object({ shape: z.literal("array"), items: z.array(Value) }),
    z.object({ shape: z.literal("set"), items: z.array(Value) }),
    z.object({ shape: z.literal("map"), entries: z.array(z.tuple([Value, Value])) }),
    z.object({ shape: z.literal("object"), type: z.string(), fields: z.array(z.tuple([z.string(), Value])) }),
  ]),
);
export type TraceCell = z.infer<typeof Cell>;

const Frame = z.object({ name: z.string(), vars: z.array(z.tuple([z.string(), Value])) });
export type TraceFrame = z.infer<typeof Frame>;

const Step = z.tuple([z.number(), z.number(), z.number(), z.array(Frame), z.array(Cell)]);
export interface TraceStep {
  /** The line about to run; 0 once the outermost call has returned. */
  line: number;
  steps: number;
  cells: number;
  /** Outermost first. */
  frames: TraceFrame[];
  heap: TraceCell[];
}

const Totals = z.tuple([z.number(), z.number(), z.record(z.string(), z.number())]);
export interface GrowthPoint {
  n: number;
  steps: number;
  peak: number;
  lines: Record<number, number>;
}

export type PointerPair = [array: string, index: string];

const MARK = "\u001e";

function* records(stdout: string): Generator<[kind: string, body: string]> {
  for (const line of stdout.split("\n")) {
    const at = line.indexOf(MARK);
    if (at >= 0) yield [line[at + 1], line.slice(at + 2)];
  }
}

/** The browser is not a boundary we trust more than any other: every record is checked. A bad one is dropped. */
function read<T>(schema: z.ZodType<T>, body: string): T | null {
  try {
    const parsed = schema.safeParse(JSON.parse(body));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

const Names = z.array(z.string());
const Pairs = z.array(z.tuple([z.string(), z.string()]));

export interface Trace {
  steps: TraceStep[];
  pointers: PointerPair[];
  /** Stopped at the most steps a walk shows. */
  cut: boolean;
  /** What the code threw, or why it didn't load. */
  error: string | null;
}

export function readTrace(stdout: string): Trace {
  const out: Trace = { steps: [], pointers: [], cut: false, error: null };
  for (const [kind, body] of records(stdout)) {
    if (kind === "T") {
      const s = read(Step, body);
      if (s) out.steps.push({ line: s[0], steps: s[1], cells: s[2], frames: s[3], heap: s[4] });
    } else if (kind === "P") out.pointers.push(...(read(Pairs, body) ?? []));
    else if (kind === "X") out.cut = true;
    else if (kind === "L" || kind === "E") out.error = body;
  }
  // A program that is cut short ends by throwing, which is ours and not the member's.
  return out.cut ? { ...out, error: null } : out;
}

export function readGrowth(stdout: string, n: number): { point: GrowthPoint | null; unknown: string[]; error: string | null } {
  let point: GrowthPoint | null = null;
  let error: string | null = null;
  const unknown = new Set<string>();
  for (const [kind, body] of records(stdout)) {
    if (kind === "G") {
      const g = read(Totals, body);
      if (g) point = { n, steps: g[0], peak: g[1], lines: Object.fromEntries(Object.entries(g[2]).map(([l, s]) => [Number(l), s])) };
    } else if (kind === "U") for (const name of read(Names, body) ?? []) unknown.add(name);
    else if (kind === "L" || kind === "E") error = body;
  }
  return { point, unknown: [...unknown].sort(), error };
}

export interface GrowthReport {
  time: GrowthClass | null;
  space: GrowthClass | null;
  /** Every line that ran, in order, with its steps at the largest size and the class they fit. */
  lines: { line: number; steps: number; cls: GrowthClass | null }[];
}

/** A cost we don't know could be the whole answer, so with one in the code no class is named. */
export function growthReport(points: GrowthPoint[], unknown: string[]): GrowthReport {
  const fit = (of: (p: GrowthPoint) => number) => (unknown.length > 0 ? null : fitGrowth(points.map((p) => ({ n: p.n, y: of(p) }))));
  const last = points.reduce<GrowthPoint | null>((best, p) => (best && best.n > p.n ? best : p), null);
  const lines = [...new Set(points.flatMap((p) => Object.keys(p.lines).map(Number)))].sort((a, b) => a - b);
  return {
    time: fit((p) => p.steps),
    space: fit((p) => p.peak),
    lines: lines.map((line) => ({ line, steps: last?.lines[line] ?? 0, cls: fit((p) => p.lines[line] ?? 0) })),
  };
}
