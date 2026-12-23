import { oneStatementPerLine, sameJson, type ProblemCaseResult, type ProblemRun } from "@/lib/domain/problems";
import { isolate, limitReached, LIMIT_TEXT, neverLoaded, unanswered } from "./isolate";

/** F35 — runs a practice submission's JavaScript in the isolate, and judges what came back. */
export interface ProblemScript {
  name: string;
  /** The body of an async function. Whatever it returns is compared as JSON. */
  run: string;
  expected: unknown;
  /** How the call reads to a member; the script itself when left out. */
  shown?: string;
  /** Decides whether what came back is right. Left out: it must equal `expected`. */
  accepts?: (actual: unknown) => boolean;
}

const MAX_SHOWN = 300;

/** `setup` loads before the member's code: node classes and helpers the scripts call. */
export async function runScripts(code: string, scripts: ProblemScript[], setup = ""): Promise<ProblemRun> {
  const ran = await isolate({ setup, code, scripts: scripts.map((s) => s.run) });
  const error = neverLoaded(ran);
  if (error !== null) return { results: [], passed: 0, total: scripts.length, logs: ran.logs, error: clip(plain(error)) };
  const results = scripts.map((script, i): ProblemCaseResult => {
    const c = ran.cases[i];
    return {
      name: script.name,
      input: clip(script.shown ?? oneStatementPerLine(script.run)),
      expected: clip(JSON.stringify(script.expected)),
      actual: clip(c ? (c.ok ? c.value : plain(c.value)) : unanswered(ran, i)),
      passed: c?.ok === true && accepts(script, parse(c.value)),
      logs: c?.logs ?? [],
    };
  });
  return { results, passed: results.filter((r) => r.passed).length, total: scripts.length, logs: ran.logs, error: null };
}

const accepts = (script: ProblemScript, actual: unknown): boolean =>
  script.accepts ? script.accepts(actual) : sameJson(actual, script.expected);

/** Hitting a limit reads as a sentence; anything else stays as it was thrown. */
function plain(error: string): string {
  const limit = limitReached(error);
  return limit ? LIMIT_TEXT[limit] : error;
}

function parse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

function clip(s: string): string {
  return s.length > MAX_SHOWN ? `${s.slice(0, MAX_SHOWN - 1)}…` : s;
}
