import type { CodeLanguage } from "@/lib/domain/drill";
import type { Result } from "@/lib/domain/types";
import { ok } from "@/lib/domain/types";
import type { ProblemSignature } from "@/lib/domain/problem-signature";
import type { Judge } from "@/lib/drill/judge";
import { programInput } from "@/lib/drill/harness/protocol";
import { javascriptSetup } from "@/lib/drill/harness/javascript";
import { instrumentJs } from "./instrument-js";
import type { TraceMode } from "./limits";
import { instrumentCpp } from "./instrument-cpp";
import { cppTrace } from "./runtime-cpp";
import { instrumentJava } from "./instrument-java";
import { javaTrace } from "./runtime-java";
import { jsMain, jsRuntime } from "./runtime-js";
import { pythonTrace } from "./runtime-python";

export type { TraceMode } from "./limits";
export type Traced = Pick<Judge, "signature" | "resultFrom">;

/** Names the judge's own code defines, so a call to one is not a mystery. */
export const judgeNames = (sig: ProblemSignature): string[] => ["ListNode", "TreeNode", "NextNode", "GraphNode", "Judge", ...(sig.kind === "function" && sig.oracle ? [sig.oracle.name] : [])];

const quoted = (records: [string, unknown][]) => records.map(([kind, value]) => JSON.stringify(`\u001e${kind}${JSON.stringify(value)}`));

/** What a traced program reads: one case, and whether to show every step or only count. One build does both. */
export const traceInput = (args: unknown[], mode: TraceMode): string => programInput([args], 0, { mode });

/** A whole program that runs the case on stdin and reports on itself (see `lib/domain/trace.ts`). */
export function traceProgram(language: CodeLanguage, judge: Traced, code: string): Result<Record<string, string>> {
  const { signature: sig, resultFrom } = judge;
  if (language === "python") return ok(pythonTrace(sig, resultFrom, code));
  const made = (language === "java" ? instrumentJava : language === "cpp" ? instrumentCpp : instrumentJs)(code, judgeNames(sig));
  if (!made.ok) return made;
  if (language === "java") return ok(javaTrace(sig, resultFrom, made.value.code, made.value));
  if (language === "cpp") return ok(cppTrace(sig, resultFrom, made.value));
  const first = sig.kind === "function" ? (sig.params[0]?.name ?? "") : "";
  const notes = quoted([["U", made.value.unknown], ["P", made.value.pointers]]).map((r) => `print(${r});`);
  return ok({ "main.js": [javascriptSetup(sig, resultFrom), jsRuntime(), notes.join(" "), made.value.code, jsMain(resultFrom, first, sig.kind === "class")].join("\n") });
}
