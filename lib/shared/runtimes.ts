/**
 * F36 — the language runtimes a member's browser downloads, in one place.
 *
 * Exact versions only: a runtime that changes under us could mark a right
 * answer wrong. The workers in `public/workers/` are plain files, so each
 * repeats its own address; a test keeps them equal to these.
 */
export const RUNTIMES = {
  /** CPython compiled to WebAssembly (MPL-2.0). */
  python: { name: "the Python runtime", base: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/", megabytes: 10 },
  /** javac and TeaVM (Apache-2.0). */
  java: { name: "the Java compiler", base: "https://cdn.jsdelivr.net/npm/@live-codes/java-wasm@0.1.0/dist/teavm/", megabytes: 3 },
  /** clang and LLVM (Apache-2.0 with LLVM exception; packaging ISC). */
  cpp: { name: "the C++ compiler", base: "https://cdn.jsdelivr.net/npm/@yowasp/clang@22.0.0-git20695-13/gen/", megabytes: 25 },
} as const;

export const firstRunNote = (language: keyof typeof RUNTIMES): string =>
  `The first run downloads ${RUNTIMES[language].name}, about ${RUNTIMES[language].megabytes} MB.`;

/**
 * What a worker under `/workers/` may do. A member's code runs in one, so it may
 * reach the three runtimes and nothing else: not our own origin, whose pages
 * and actions would answer with the member's session.
 */
export function workerCsp(): string {
  const bases = Object.values(RUNTIMES).map((r) => r.base).join(" ");
  return [`default-src 'none'`, `script-src 'unsafe-eval' ${bases}`, `connect-src ${bases}`, `worker-src 'none'`].join("; ");
}
