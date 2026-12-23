"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PencilLine } from "lucide-react";
import { growthInputs } from "@/app/actions/problems";
import type { RunEngine } from "@/components/run-engine";
import { Button, ErrorRegion } from "@/components/ui";
import { useNavHeight } from "@/components/use-nav-height";
import type { ProblemLanguage } from "@/lib/domain/problems";
import { SAMPLE_CASES } from "@/lib/domain/problems";
import type { Judge } from "@/lib/drill/judge";
import { GrowthView } from "./growth";
import { grow, walk, type Growth, type Walk } from "./tracing";
import { WalkView } from "./walk";

/**
 * F36 — the member's own code, watched: a step at a time on one test, and
 * measured on inputs that get larger. Everything runs in their browser. The
 * server gives the larger inputs and never sees the code.
 */
export default function Visualiser({
  slug,
  judge,
  language,
  code,
  getEngine,
  onMark,
  onClose,
}: {
  slug: string;
  judge: Judge;
  language: ProblemLanguage;
  code: string;
  getEngine: () => RunEngine;
  /** The line the editor should point at. */
  onMark: (line: number | null) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"walk" | "growth">("walk");
  const [picked, setPicked] = useState(0);
  const [at, setAt] = useState(0);
  const [walked, setWalked] = useState<Walk | null>(null);
  const [grown, setGrown] = useState<Growth | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // Only the latest question may answer: a slower, older one is let go.
  const turn = useRef(0);

  const start = useCallback(
    async (kind: "walk" | "growth", which: number) => {
      const mine = ++turn.current;
      const alive = () => turn.current === mine;
      const say = (line: string) => alive() && setBusy(line);
      const job = { engine: getEngine(), judge, language, code };
      setBusy("Getting ready");
      try {
        if (kind === "walk") {
          const r = await walk(job, judge.cases[which].args, say);
          if (alive()) setAt(0), setWalked(r);
          return;
        }
        const inputs = await growthInputs(slug);
        const r: Growth = inputs.ok ? await grow(job, inputs.value, say, alive) : { ok: false, error: inputs.error.message };
        if (alive()) setGrown(r);
      } catch {
        const error = "We couldn't reach Roleform. Your code is still here. Check your connection and try again.";
        if (alive()) (kind === "walk" ? setWalked : setGrown)({ ok: false, error });
      } finally {
        if (alive()) setBusy(null);
      }
    },
    [code, getEngine, judge, language, slug],
  );

  useNavHeight();
  useEffect(() => {
    void start("walk", 0);
    const counter = turn;
    return () => void counter.current++;
  }, [start]);

  const line = tab === "walk" && walked?.ok ? (walked.trace.steps[at]?.line ?? null) : null;
  const heaviest = tab === "growth" && grown?.ok ? [...grown.measured.lines].sort((a, b) => b.steps - a.steps)[0]?.line : null;
  useEffect(() => onMark(line || heaviest || null), [line, heaviest, onMark]);

  const show = (next: "walk" | "growth") => {
    setTab(next);
    if (next === "growth" ? !grown : !walked) void start(next, picked);
  };
  const result = tab === "walk" ? walked : grown;

  return (
    <section className="workbench-panel" data-panel="visualiser" aria-label="Visualiser">
      <div className="workbench-head">
        <div className="seg" role="group" aria-label="Visualiser view">
          <button type="button" aria-pressed={tab === "walk"} onClick={() => show("walk")}>
            Step by step
          </button>
          <button type="button" aria-pressed={tab === "growth"} onClick={() => show("growth")}>
            Growth
          </button>
        </div>
        {tab === "walk" ? (
          <span className="field-inline viz-input">
            <select
              className="input input-inline cursor-pointer"
              aria-label="Test to walk through"
              value={picked}
              disabled={busy !== null}
              onChange={(e) => {
                setPicked(Number(e.target.value));
                void start("walk", Number(e.target.value));
              }}
            >
              {judge.cases.slice(0, SAMPLE_CASES).map((c, i) => (
                <option key={i} value={i}>
                  {`Test ${i + 1}: ${c.shown.length > 44 ? `${c.shown.slice(0, 43)}…` : c.shown}`}
                </option>
              ))}
            </select>
          </span>
        ) : null}
        <Button variant="secondary" size="sm" className="ml-auto" onClick={onClose}>
          <PencilLine className="lucide h-4 w-4" aria-hidden /> Back to editing
        </Button>
      </div>
      {busy ? (
        <p className="viz-body viz-quiet" role="status">
          {busy}
        </p>
      ) : !result ? null : !result.ok ? (
        <div className="viz-body">
          <ErrorRegion title="There's nothing to show yet">
            <span className="whitespace-pre-line">{result.error}</span>
          </ErrorRegion>
        </div>
      ) : "trace" in result ? (
        <WalkView trace={result.trace} note={result.note} code={code} at={at} onAt={setAt} />
      ) : (
        <GrowthView measured={result.measured} code={code} onMark={onMark} />
      )}
    </section>
  );
}
