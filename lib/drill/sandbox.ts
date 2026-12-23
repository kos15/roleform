import { sameValue, type CaseResult } from "@/lib/domain/drill";
import { isolate, limitReached, LIMIT_TEXT, neverLoaded, unanswered } from "./isolate";

/**
 * F26 — runs one JavaScript function against its tests, in the isolate.
 *
 * Two callers, both server-side:
 *   - "Run tests" on a JavaScript submission (the user's code)
 *   - checking a generated challenge's own tests against its reference
 *     solution BEFORE a user ever sees them (lib/ai/services/drill.ts) — a test the
 *     model got wrong is dropped, not shown.
 */
const MAX_SHOWN = 200;

export interface SandboxCase {
  args: unknown[];
  expected: unknown;
}

/** Null when there was no room to run it within `wait` ms: then there is nothing to say about the code. */
export async function runJsCases(code: string, functionName: string, cases: SandboxCase[], wait?: number): Promise<CaseResult[] | null> {
  const job = {
    setup: "",
    code,
    scripts: cases.map((c) => `if (typeof ${functionName} !== "function") throw new Error("Function ${functionName} is not defined"); return ${functionName}(...JSON.parse(${JSON.stringify(JSON.stringify(c.args))}));`),
  };
  const ran = await isolate(job, wait);
  if (ran.ended === "busy") return null;
  const error = neverLoaded(ran);
  return cases.map((c, i) => {
    const got = error !== null ? { ok: false, value: error } : (ran.cases[i] ?? { ok: false, value: unanswered(ran, i) });
    const limit = got.ok ? null : limitReached(got.value);
    return {
      passed: got.ok && sameValue(parse(got.value), c.expected),
      input: shown(c.args),
      expected: shown(c.expected),
      actual: limit === "time" ? "Timed out (1s per test)" : (limit ? LIMIT_TEXT[limit] : got.value).slice(0, MAX_SHOWN),
    };
  });
}

function parse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function shown(v: unknown): string {
  const s = JSON.stringify(v);
  return s.length > MAX_SHOWN ? `${s.slice(0, MAX_SHOWN - 1)}…` : s;
}
