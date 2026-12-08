import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { guardedSession, RUN_DEADLINE_MS, type WorkerLike } from "@/lib/drill/db-guard";
import type { DbProblem } from "@/lib/drill/db-bank";

/**
 * F26.4 — the deadline around a drill run. PGlite is single-threaded wasm, so
 * PostgreSQL's statement_timeout never fires: a runaway recursive CTE would
 * spin forever. The engine runs in a Web Worker; when a run outlives its
 * deadline the worker is terminated, a fresh one is opened on the same drill,
 * and the member is told what happened.
 */

const PROBLEM = { slug: "p", engine: "postgres", solution: "select 1" } as unknown as DbProblem;
type Msg = { id: number; op: "open" | "run" | "check"; problem?: DbProblem; src?: string };

/** A fake worker: answers each message through `reply`, or never, if it hangs. */
class FakeWorker implements WorkerLike {
  static spawned: FakeWorker[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  received: Msg[] = [];
  terminated = false;
  constructor(private reply: (m: Msg) => unknown | "hang") {
    FakeWorker.spawned.push(this);
  }
  postMessage(m: Msg) {
    this.received.push(m);
    const value = this.reply(m);
    if (value === "hang") return;
    queueMicrotask(() => this.onmessage?.({ data: { id: m.id, ok: true, value } }));
  }
  terminate() {
    this.terminated = true;
  }
}

const OK = { ok: true, output: { columns: ["n"], rows: [[1]] }, probes: [] };
const answer = (hangOn?: string) => (m: Msg) =>
  m.op === "open" ? null : m.src === hangOn ? "hang" : m.op === "run" ? OK : { run: OK, verdict: { match: true, reason: "ok" } };

beforeEach(() => {
  FakeWorker.spawned = [];
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("guardedSession", () => {
  it("opens the drill in the worker and passes a run's result through", async () => {
    const s = await guardedSession(PROBLEM, () => new FakeWorker(answer()));
    expect(FakeWorker.spawned[0].received[0]).toMatchObject({ op: "open", problem: PROBLEM });
    await expect(s.run("select 1")).resolves.toEqual(OK);
  });

  it("a run that outlives the deadline is stopped and explained, never left spinning", async () => {
    const s = await guardedSession(PROBLEM, () => new FakeWorker(answer("loop")));
    const pending = s.run("loop");
    await vi.advanceTimersByTimeAsync(RUN_DEADLINE_MS + 1);
    const r = await pending;
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/Stopped after 5 seconds/);
    expect(FakeWorker.spawned[0].terminated).toBe(true);
  });

  it("after a stop, a fresh worker reopens the drill and the next run works", async () => {
    const s = await guardedSession(PROBLEM, () => new FakeWorker(answer("loop")));
    const pending = s.run("loop");
    await vi.advanceTimersByTimeAsync(RUN_DEADLINE_MS + 1);
    await pending;
    expect(FakeWorker.spawned).toHaveLength(2);
    expect(FakeWorker.spawned[1].received[0]).toMatchObject({ op: "open", problem: PROBLEM });
    await expect(s.run("select 1")).resolves.toEqual(OK);
  });

  it("a check that overruns is a 'Not yet' with the reason, not a hang", async () => {
    const s = await guardedSession(PROBLEM, () => new FakeWorker(answer("loop")));
    const pending = s.check("loop");
    await vi.advanceTimersByTimeAsync(2 * RUN_DEADLINE_MS + 1);
    const { run, verdict } = await pending;
    expect(run.ok).toBe(false);
    expect(verdict.match).toBe(false);
    expect(verdict.reason).toMatch(/Stopped after/);
  });

  it("an error the worker reports comes back as a failed run", async () => {
    const s = await guardedSession(PROBLEM, () => {
      const w = new FakeWorker(() => "hang");
      w.postMessage = (m: Msg) => {
        w.received.push(m);
        queueMicrotask(() =>
          w.onmessage?.({ data: m.op === "open" ? { id: m.id, ok: true, value: null } : { id: m.id, ok: false, error: "boom" } }),
        );
      };
      return w;
    });
    await expect(s.run("x")).resolves.toEqual({ ok: false, error: "boom" });
  });

  it("close terminates the worker", async () => {
    const s = await guardedSession(PROBLEM, () => new FakeWorker(answer()));
    await s.close();
    expect(FakeWorker.spawned[0].terminated).toBe(true);
  });
});
