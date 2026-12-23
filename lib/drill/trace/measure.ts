import { growthReport, readGrowth, readTrace, type GrowthPoint, type GrowthReport, type Trace } from "@/lib/domain/trace";
import { traceInput, traceProgram, type Traced, type TraceMode } from "./program";

/**
 * F36 — runs a traced JavaScript program right here, with no sandbox.
 *
 * For our own code only: the answers in the library and the examples in the
 * lessons, in tests and in `pnpm check:drill`. A member's code is traced in
 * their own browser, in a worker, and never by this.
 */
function runHere(judge: Traced, code: string, mode: TraceMode, args: unknown[]): string {
  const made = traceProgram("javascript", judge, code);
  if (!made.ok) throw new Error(made.error.message);
  const lines: string[] = [];
  new Function("print", "stdin", made.value["main.js"])((l: string) => lines.push(l), traceInput(args, mode));
  return lines.join("\n");
}

export function measureJs(judge: Traced, code: string, cases: { n: number; args: unknown[] }[]): GrowthReport & { points: GrowthPoint[]; unknown: string[] } {
  const points: GrowthPoint[] = [];
  const unknown = new Set<string>();
  for (const c of cases) {
    const r = readGrowth(runHere(judge, code, "growth", c.args), c.n);
    if (r.error) throw new Error(r.error);
    if (r.point) points.push(r.point);
    r.unknown.forEach((u) => unknown.add(u));
  }
  return { ...growthReport(points, [...unknown]), points, unknown: [...unknown] };
}

export const walkJs = (judge: Traced, code: string, args: unknown[]): Trace => readTrace(runHere(judge, code, "walk", args));
