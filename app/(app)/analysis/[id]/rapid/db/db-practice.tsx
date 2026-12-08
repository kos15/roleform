"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Eye, Lightbulb, Play, Send, XCircle } from "lucide-react";
import { Button, Card, ErrorRegion, Tag } from "@/components/ui";
import { DB_ENGINES, type DbEngine, type DbOutput, type DbRun, type DbVerdict } from "@/lib/domain/db-drill";
import type { DbProblem } from "@/lib/drill/db-bank";
import type { DbSession } from "@/lib/drill/db-runner";
import { Choice, Prose } from "../shared";

/** What each engine really is here, said plainly — an emulation never poses as the real thing. */
const ENGINE_NOTE: Record<DbEngine, string> = {
  mysql:
    "Runs on PostgreSQL 17 in your browser. MySQL's backtick names and `LIMIT offset, count` are translated, and IFNULL, IF, DATEDIFF and CURDATE are defined — other MySQL-only features are not emulated.",
  postgres: "Real PostgreSQL 17, running in your browser (PGlite). Every run is rolled back, so the tables start fresh each time.",
  mongodb:
    "MongoDB's query language, running in your browser (mingo): find with sort / skip / limit, aggregate and countDocuments. Arguments are read as data, never run as code.",
  supabase:
    "PostgreSQL 17 with Supabase's `auth.uid()`, `auth.jwt()` and the `authenticated` / `anon` roles. Your SQL runs as the table owner, like the SQL editor; the checks then run as each member.",
};

const DIFFICULTY_LABEL = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

export function DbPractice({ bank }: { bank: DbProblem[] }) {
  const [engine, setEngine] = useState<DbEngine>("postgres");
  const problems = bank.filter((p) => p.engine === engine);
  const [slug, setSlug] = useState(problems[0]?.slug ?? "");
  const problem = bank.find((p) => p.slug === slug) ?? problems[0];

  const [src, setSrc] = useState(problem?.starter ?? "");
  const [run, setRun] = useState<DbRun | null>(null);
  const [verdict, setVerdict] = useState<DbVerdict | null>(null);
  const [hints, setHints] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [busy, setBusy] = useState<"open" | "run" | "check" | null>("open");
  const [loadError, setLoadError] = useState<string | null>(null);
  const session = useRef<DbSession | null>(null);

  // One engine per opened drill. Opening is lazy: nothing loads until this tab.
  useEffect(() => {
    if (!problem) return;
    let cancelled = false;
    setSrc(problem.starter);
    setRun(null);
    setVerdict(null);
    setHints(0);
    setShowSolution(false);
    setLoadError(null);
    setBusy("open");
    (async () => {
      try {
        const { openBrowserSession } = await import("@/lib/drill/db-browser");
        const s = await openBrowserSession(problem);
        if (cancelled) return void s.close();
        session.current = s;
      } catch (e) {
        console.error("db drill engine failed to open", e);
        if (!cancelled) setLoadError("The practice engine didn't load. Check your connection and reopen this drill.");
      } finally {
        if (!cancelled) setBusy(null);
      }
    })();
    return () => {
      cancelled = true;
      const s = session.current;
      session.current = null;
      void s?.close();
    };
  }, [problem]);

  // A run belongs to the drill it started on: if the member switched drills
  // while it ran, its result is dropped rather than shown under the new one.
  const act = useCallback(
    async (kind: "run" | "check") => {
      const s = session.current;
      if (!s) return;
      setBusy(kind);
      setVerdict(null);
      try {
        if (kind === "run") {
          const r = await s.run(src);
          if (session.current === s) setRun(r);
        } else {
          const r = await s.check(src);
          if (session.current === s) {
            setRun(r.run);
            setVerdict(r.verdict);
          }
        }
      } catch {
        if (session.current === s) setRun({ ok: false, error: "The engine stopped. Reopen this drill to try again." });
      } finally {
        if (session.current === s) setBusy(null);
      }
    },
    [src],
  );
  const onRun = useCallback(() => act("run"), [act]);
  const onCheck = useCallback(() => act("check"), [act]);

  const pickEngine = (next: DbEngine) => {
    setEngine(next);
    setSlug(bank.find((p) => p.engine === next)?.slug ?? "");
  };

  if (!problem) return null;
  const isMongo = problem.engine === "mongodb";

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end gap-6">
        <Choice
          label="Database"
          options={DB_ENGINES.map((e) => ({ value: e.key, label: e.label }))}
          value={engine}
          onChange={pickEngine}
          disabled={busy === "run" || busy === "check"}
        />
        <Choice
          label="Drill"
          options={problems.map((p) => ({ value: p.slug, label: `${DIFFICULTY_LABEL[p.difficulty]} · ${p.title}` }))}
          value={problem.slug}
          onChange={setSlug}
          disabled={busy === "run" || busy === "check"}
        />
      </div>

      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Tag tone="outline">{DIFFICULTY_LABEL[problem.difficulty]}</Tag>
          <Tag tone="muted">{problem.topic}</Tag>
        </div>
        <h3 className="mb-3">{problem.title}</h3>
        <Prose text={problem.statement} className="leading-relaxed" />

        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium text-[var(--color-text-muted)]">
            {isMongo ? "Collections" : "Tables and rows"}
          </summary>
          <pre className="code-block mt-3 max-h-[320px]">
            {isMongo ? JSON.stringify(problem.collections, null, 2) : problem.setup.trim()}
          </pre>
        </details>

        <Prose text={ENGINE_NOTE[problem.engine]} className="mt-4 text-sm text-[var(--color-text-faint)]" />
      </Card>

      <Card>
        <label htmlFor="db-src" className="eyebrow mb-2 block">
          Your {isMongo ? "command" : "SQL"}
        </label>
        <textarea
          id="db-src"
          className="code-editor min-h-[220px]"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          rows={10}
          value={src}
          onChange={(e) => setSrc(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void onRun();
            }
          }}
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={onRun} busy={busy === "run"} disabled={busy !== null || !!loadError}>
            <Play className="lucide h-4 w-4" /> Run
          </Button>
          <Button onClick={onCheck} busy={busy === "check"} disabled={busy !== null || !!loadError}>
            <Send className="lucide h-4 w-4" /> Check answer
          </Button>
          <Button variant="ghost" onClick={() => setHints((n) => Math.min(3, n + 1))} disabled={hints >= 3}>
            <Lightbulb className="lucide h-4 w-4" /> Hint {hints} of 3
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              if (showSolution || window.confirm("Show the full solution? Try a hint first if you haven't.")) {
                setShowSolution(true);
              }
            }}
          >
            <Eye className="lucide h-4 w-4" /> Solution
          </Button>
          <span className="text-sm text-[var(--color-text-faint)]">
            {busy === "open" ? `Starting ${isMongo ? "the query engine" : "PostgreSQL"} in your browser…` : "⌘/Ctrl + Enter runs"}
          </span>
        </div>

        {hints > 0 ? (
          <ol className="mt-4 grid gap-2">
            {problem.hints.slice(0, hints).map((h, i) => (
              <li key={i} className="note">
                <Prose text={`${i + 1}. ${h}`} className="text-sm" />
              </li>
            ))}
          </ol>
        ) : null}
      </Card>

      {loadError ? <ErrorRegion title="Couldn't start the engine">{loadError}</ErrorRegion> : null}

      {verdict ? (
        <div className="note flex items-start gap-3" role="status">
          {verdict.match ? (
            <CheckCircle2 className="lucide mt-0.5 h-5 w-5 shrink-0 text-[var(--color-accent-600)]" />
          ) : (
            <XCircle className="lucide mt-0.5 h-5 w-5 shrink-0 text-[var(--color-text-muted)]" />
          )}
          <div>
            <strong className="block">{verdict.match ? "Correct" : "Not yet"}</strong>
            <span className="text-sm">{verdict.reason}</span>
          </div>
        </div>
      ) : null}

      {/* A failed check already says why in the verdict; don't say it twice. */}
      {run && !(verdict && !run.ok) ? <RunResult run={run} isMongo={isMongo} /> : null}

      {showSolution ? (
        <Card className="card-accent">
          <p className="eyebrow mb-2">Solution</p>
          <pre className="code-block">{problem.solution}</pre>
          <Prose text={problem.explanation} className="mt-3 leading-relaxed" />
          <p className="eyebrow mb-2 mt-5">The usual mistake</p>
          <pre className="code-block">{problem.trap.answer}</pre>
          <Prose text={problem.trap.why} className="mt-3 leading-relaxed" />
        </Card>
      ) : null}
    </div>
  );
}

function RunResult({ run, isMongo }: { run: DbRun; isMongo: boolean }) {
  if (!run.ok) return <ErrorRegion title="The query didn't run">{run.error}</ErrorRegion>;
  if (run.probes.length > 0) {
    return (
      <Card>
        <p className="eyebrow mb-3">Checks, run as each member</p>
        <ul className="grid gap-4">
          {run.probes.map((p) => (
            <li key={p.label}>
              <p className="mb-1.5 text-sm font-medium">As {p.label}</p>
              {p.error ? (
                <p className="text-sm text-[var(--color-text-muted)]">Refused — {p.error}</p>
              ) : (
                <OutputTable output={p.output!} isMongo={false} />
              )}
            </li>
          ))}
        </ul>
      </Card>
    );
  }
  return (
    <Card>
      <p className="eyebrow mb-3">Result</p>
      <OutputTable output={run.output} isMongo={isMongo} />
    </Card>
  );
}

function cell(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function OutputTable({ output, isMongo }: { output: DbOutput; isMongo: boolean }) {
  if (output.rows.length === 0) {
    return <p className="text-sm text-[var(--color-text-muted)]">{output.columns.length ? "No rows." : "Done — nothing returned."}</p>;
  }
  if (isMongo) {
    return <pre className="code-block">{output.rows.map((r) => JSON.stringify(r[0])).join("\n")}</pre>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="table">
        <thead>
          <tr>
            {output.columns.map((c, i) => (
              <th key={i}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {output.rows.slice(0, 200).map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j} className="tabular-nums">
                  {cell(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {output.rows.length > 200 ? (
        <p className="mt-2 text-sm text-[var(--color-text-faint)]">Showing 200 of {output.rows.length} rows.</p>
      ) : null}
    </div>
  );
}
