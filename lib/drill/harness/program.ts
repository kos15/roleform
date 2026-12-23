import type { ProblemSignature, ResultFrom } from "@/lib/domain/problem-signature";
import type { ProblemLanguage } from "@/lib/domain/problems";
import { cppProgram } from "./cpp";
import { javaProgram } from "./java";
import { pythonProgram } from "./python";

/** The languages that run in the member's browser. JavaScript runs on the server. */
export type BrowserLanguage = Exclude<ProblemLanguage, "javascript">;

const PROGRAM: Record<BrowserLanguage, (sig: ProblemSignature, code: string, from: ResultFrom) => Record<string, string>> = {
  python: pythonProgram,
  java: javaProgram,
  cpp: cppProgram,
};

/** Every file of the program around one answer. */
export const programFiles = (language: BrowserLanguage, sig: ProblemSignature, code: string, from: ResultFrom): Record<string, string> =>
  PROGRAM[language](sig, code, from);

const OURS = new Set(["main.py", "Main.java", "Judge.java", "main.cc", "pre.h", "ListNode.java", "TreeNode.java", "NextNode.java", "GraphNode.java"]);

/** Whether a compile error points at the member's own file or at the part we wrote around it. */
export const isMemberFile = (file: string): boolean => !OURS.has(file.split("/").pop() ?? file);
