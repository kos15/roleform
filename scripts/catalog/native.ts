import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ProblemSignature, ResultFrom } from "../../lib/domain/problem-signature";
import { cppProgram } from "../../lib/drill/harness/cpp";
import { javaProgram } from "../../lib/drill/harness/java";
import { programInput, readProgram } from "../../lib/drill/harness/protocol";
import { pythonProgram } from "../../lib/drill/harness/python";

/**
 * F36 — runs our own reference answers with the tools on this machine:
 * python3, javac + java, g++. The files are the ones the browser compiles, so a
 * pass here means the harness and the answer agree. Never runs a member's code.
 */
export type NativeLanguage = "python" | "java" | "cpp";

export interface NativeResult {
  /** One value per case; a string error when a case failed to give one. */
  results: { ok: boolean; value: unknown }[];
  error: string | null;
}

const RUN_MS = 30_000;

export async function runNative(language: NativeLanguage, sig: ProblemSignature, code: string, from: ResultFrom, cases: unknown[][]): Promise<NativeResult> {
  const files = language === "python" ? pythonProgram(sig, code, from) : language === "java" ? javaProgram(sig, code, from) : cppProgram(sig, code, from);
  return withNative(language, files, async (run) => read(await run(programInput(cases, 0)), cases.length), (error) => ({ results: [], error }));
}

/** Builds a program once and hands over a way to run it, as often as `use` likes. */
export async function withNative<T>(language: NativeLanguage, files: Record<string, string>, use: (run: (stdin: string) => Promise<Ran>) => Promise<T>, broken: (error: string) => T): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), "drill-"));
  try {
    const all = language === "python" ? { "main.py": `import sys\n__stdin = sys.stdin.read()\n${files["main.py"]}` } : files;
    await Promise.all(Object.entries(all).map(([name, text]) => writeFile(join(dir, name), text)));
    const build = BUILD[language]?.(Object.keys(files));
    if (build) {
      const built = await exec(build[0], build.slice(1), dir);
      if (built.status !== 0) return broken(built.stderr || built.stdout);
    }
    const [command, ...args] = RUN[language];
    return await use((stdin) => exec(command, args, dir, stdin));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const BUILD: Partial<Record<NativeLanguage, (files: string[]) => string[]>> = {
  java: (files) => ["javac", "-J-XX:TieredStopAtLevel=1", "-nowarn", "-Xlint:none", ...files],
  cpp: () => ["g++", "-std=c++20", "-O0", "-fno-exceptions", "-D_GLIBCXX_ASSERTIONS", "-w", "main.cc", "-o", "main"],
};
const RUN: Record<NativeLanguage, string[]> = {
  python: ["python3", "-I", "main.py"],
  java: ["java", "-XX:TieredStopAtLevel=1", "-Xshare:auto", "Main"],
  cpp: ["./main"],
};

function read(ran: Ran, total: number): NativeResult {
  const out = readProgram(ran.stdout);
  const results = Array.from({ length: total }, (_, i) => {
    const c = out.cases.get(i);
    if (!c) return { ok: false, value: "stopped" };
    return { ok: c.ok, value: c.ok ? (JSON.parse(c.value) as unknown) : c.value };
  });
  return { results, error: out.done ? null : out.unloaded ?? (ran.stderr.trim().split("\n").slice(-3).join(" ") || `stopped with status ${ran.status}`) };
}

export interface Ran {
  status: number | null;
  stdout: string;
  stderr: string;
}

function exec(command: string, args: string[], cwd: string, input = ""): Promise<Ran> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, timeout: RUN_MS });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d: Buffer) => (stdout += d.toString()));
    child.stderr.on("data", (d: Buffer) => (stderr += d.toString()));
    child.on("error", (e) => resolve({ status: -1, stdout, stderr: String(e) }));
    child.on("close", (status) => resolve({ status, stdout, stderr }));
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}
