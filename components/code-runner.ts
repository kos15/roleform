"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ProblemRun } from "@/lib/domain/problems";
import type { Judge } from "@/lib/drill/judge";
import type { BrowserLanguage } from "@/lib/drill/harness/program";
import { createRunEngine, runCases, type RunEngine, type RunProgress } from "./run-engine";

/**
 * F36 — the engine for one open page. Workers start on first use and stay warm,
 * so only the first run of a language waits for its download.
 */
export function useCodeRunner(judge: Judge | null) {
  const engine = useRef<RunEngine | null>(null);
  const [progress, setProgress] = useState<RunProgress | null>(null);

  useEffect(
    () => () => {
      engine.current?.dispose();
      engine.current = null;
    },
    [],
  );

  const getEngine = useCallback((): RunEngine => (engine.current ??= createRunEngine()), []);

  const run = useCallback(
    async (language: BrowserLanguage, code: string, count: number): Promise<ProblemRun> => {
      if (!judge) return { results: [], passed: 0, total: 0, logs: [], error: "This problem runs in JavaScript only." };
      try {
        return await runCases(getEngine(), language, code, judge, count, setProgress);
      } finally {
        setProgress(null);
      }
    },
    [judge, getEngine],
  );

  return { run, progress, getEngine };
}
