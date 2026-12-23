import { trapMessage, type RunEngine, type RunProgress } from "@/components/run-engine";
import type { CodeLanguage } from "@/lib/domain/drill";
import { growthReport, readGrowth, readTrace, type GrowthPoint, type GrowthReport, type Trace } from "@/lib/domain/trace";
import { traceInput, traceProgram, type Traced, type TraceMode } from "@/lib/drill/trace/program";

/**
 * F36 — runs the member's traced code in their own browser and reads what it
 * says. The same program does both jobs, so a language is compiled once: a
 * walk shows every step of one test, and growth counts them at larger sizes.
 */
const WALK_MS = 5_000;
const GROWTH_MS = 3_000;

export type Walk = { ok: true; trace: Trace; /** How it ended, when that was not by returning. */ note: string | null } | { ok: false; error: string };

export interface Measured extends GrowthReport {
  /** What n counts, in the problem's words. */
  size: string;
  points: GrowthPoint[];
  unknown: string[];
  /** Why the series ends before its last size. */
  stopped: string | null;
}
export type Growth = { ok: true; measured: Measured } | { ok: false; error: string };

export interface Job {
  engine: Pick<RunEngine, "execute">;
  judge: Traced;
  language: CodeLanguage;
  code: string;
}

async function run({ engine, judge, language, code }: Job, mode: TraceMode, args: unknown[], budgetMs: number, onProgress: (p: RunProgress) => void) {
  const made = traceProgram(language, judge, code);
  if (!made.ok) return { error: made.error.message };
  return engine.execute(language, made.value, traceInput(args, mode), { budgetMs, onProgress });
}

export async function walk(job: Job, args: unknown[], say: (line: string) => void): Promise<Walk> {
  const ran = await run(job, "walk", args, WALK_MS, (p) => say(p.line));
  if ("error" in ran) return { ok: false, error: ran.error };
  const trace = readTrace(ran.stdout);
  const why = trace.error ?? (ran.trap && !trace.cut ? trapMessage(ran.trap) : null);
  if (trace.steps.length === 0) return { ok: false, error: why ?? "It ran without a single step to show." };
  if (trace.cut) return { ok: true, trace, note: `Only the first ${trace.steps.length.toLocaleString("en")} steps are here. If it should have finished by now, look for a loop or a call that never ends.` };
  return { ok: true, trace, note: why && `It ended here. ${why}` };
}

export async function grow(job: Job, inputs: { size: string; sizes: { n: number; args: unknown[] }[] }, say: (line: string) => void, alive: () => boolean): Promise<Growth> {
  const points: GrowthPoint[] = [];
  const unknown = new Set<string>();
  let stopped: string | null = null;
  for (const [i, { n, args }] of inputs.sizes.entries()) {
    if (!alive()) break;
    const measuring = `Measuring n = ${n}, size ${i + 1} of ${inputs.sizes.length}`;
    const ran = await run(job, "growth", args, GROWTH_MS, (p) => say(p.phase === "running" ? measuring : p.line));
    if ("error" in ran) {
      if (points.length === 0) return { ok: false, error: ran.late ? `Even n = ${n} took more than ${GROWTH_MS / 1000} s. Check for a loop that never ends.` : ran.error };
      stopped = ran.late ? `n = ${n} took more than ${GROWTH_MS / 1000} s, so the measuring ends before it.` : `At n = ${n} it stopped: ${ran.error}`;
      break;
    }
    const read = readGrowth(ran.stdout, n);
    read.unknown.forEach((u) => unknown.add(u));
    const why = read.error ?? (ran.trap ? trapMessage(ran.trap) : null);
    if (why) {
      if (points.length === 0) return { ok: false, error: why };
      stopped = `At n = ${n} it ended early. ${why}`;
      break;
    }
    if (read.point) points.push(read.point);
  }
  const names = [...unknown].sort();
  return { ok: true, measured: { ...growthReport(points, names), size: inputs.size, points, unknown: names, stopped } };
}
