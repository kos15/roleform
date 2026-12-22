"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sameValue, type CaseResult } from "@/lib/domain/drill";

/** `logs` is what the code printed, across every case. */
export type PyResult = { results: CaseResult[]; passed: number; total: number; logs: string[] } | { error: string };

/**
 * Python in a Web Worker (public/workers/py-runner.js, Pyodide). The worker is
 * created on first use and kept warm; a run that outlives its deadline — an
 * infinite loop — terminates it, and the next run starts a fresh one.
 */
export function usePythonRunner() {
  const worker = useRef<Worker | null>(null);
  const [loaded, setLoaded] = useState(false);
  const seq = useRef(0);

  useEffect(() => () => worker.current?.terminate(), []);

  const run = useCallback(
    (code: string, entry: string, cases: { args: unknown[]; expected: unknown }[]): Promise<PyResult> => {
      const first = !worker.current;
      worker.current ??= new Worker("/workers/py-runner.js");
      const w = worker.current;
      const id = ++seq.current;
      // First run downloads the interpreter; later runs only execute.
      const budget = first || !loaded ? 60_000 : 10_000;

      return new Promise<PyResult>((resolve) => {
        const timer = setTimeout(() => {
          w.terminate();
          worker.current = null;
          setLoaded(false);
          resolve({ error: `Stopped after ${budget / 1000}s — check for an infinite loop.` });
        }, budget);

        w.onmessage = (event: MessageEvent) => {
          const data = event.data as
            | { id: number; ok: true; results: { ok: boolean; value: string }[]; logs?: string[] }
            | { id: number; ok: false; error: string };
          if (data.id !== id) return;
          clearTimeout(timer);
          setLoaded(true);
          if (!data.ok) {
            resolve({ error: data.error });
            return;
          }
          const results: CaseResult[] = data.results.map((r, i) => {
            let actual: unknown = null;
            try {
              actual = r.ok ? JSON.parse(r.value) : null;
            } catch {
              actual = null;
            }
            return {
              passed: r.ok && sameValue(actual, cases[i].expected),
              input: JSON.stringify(cases[i].args).slice(0, 200),
              expected: JSON.stringify(cases[i].expected).slice(0, 200),
              actual: r.value.slice(0, 200),
            };
          });
          resolve({ results, passed: results.filter((r) => r.passed).length, total: results.length, logs: data.logs ?? [] });
        };
        w.onerror = () => {
          clearTimeout(timer);
          resolve({ error: "Python couldn't load. Check your connection and try again." });
        };
        w.postMessage({ id, code, entry, cases: cases.map((c) => c.args) });
      });
    },
    [loaded],
  );

  return { run, loaded };
}
