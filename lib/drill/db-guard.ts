import type { DbRun, DbVerdict } from "@/lib/domain/db-drill";
import type { DbProblem } from "@/lib/drill/db-bank";
import type { DbSession } from "@/lib/drill/db-runner";

/**
 * F26.4 — the deadline around a drill run.
 *
 * PGlite is single-threaded WebAssembly, so PostgreSQL's `statement_timeout`
 * never fires: a recursive CTE without an end condition — a realistic mistake
 * on the reporting-line drill — would spin forever and freeze the tab. So the
 * engine lives in a Web Worker (`db-worker.ts`) and this proxy, on the main
 * thread, gives every call a deadline. When a run misses one the worker is
 * terminated (the only way to stop wasm mid-loop), a fresh worker reopens the
 * same drill, and the member gets the reason in words.
 *
 * Nothing here can hang: opening has a deadline too (the wasm download), a
 * worker that crashes or fails to load (`error` event) fails its pending
 * calls, a failed reopen is retried once on the next run, and `close()`
 * disarms every timer so a closed session never spawns another worker.
 *
 * Takes the worker factory as an argument so the logic is testable without a
 * browser (`tests/drill/db-guard.test.ts`).
 */

export const RUN_DEADLINE_MS = 5_000;
export const OPEN_DEADLINE_MS = 30_000;

/** The slice of `Worker` this proxy uses. */
export interface WorkerLike {
  postMessage(message: unknown): void;
  terminate(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

type Unsent = { op: "open"; problem: DbProblem } | { op: "run"; src: string } | { op: "check"; src: string };

export type WorkerRequest = Unsent & { id: number };

export type WorkerReply = { id: number; ok: true; value: unknown } | { id: number; ok: false; error: string };

class Overrun extends Error {}

const stopped = (ms: number) =>
  `Stopped after ${Math.round(ms / 1000)} seconds — the query was still running. A query that never ends is often a recursive one with no stop condition. The drill has been reopened with fresh tables.`;

const CRASHED = "The practice engine stopped unexpectedly. Run again to restart it, or reopen this drill.";

interface Pending {
  resolve: (v: unknown) => void;
  reject: (e: unknown) => void;
  timer?: ReturnType<typeof setTimeout>;
}

export async function guardedSession(
  problem: DbProblem,
  spawn: () => WorkerLike,
  deadlineMs: number = RUN_DEADLINE_MS,
  openDeadlineMs: number = OPEN_DEADLINE_MS,
): Promise<DbSession> {
  let worker: WorkerLike;
  let nextId = 1;
  let closed = false;
  const pending = new Map<number, Pending>();
  let ready: Promise<unknown>;

  const failAll = (error: unknown) => {
    for (const p of pending.values()) {
      clearTimeout(p.timer);
      p.reject(error);
    }
    pending.clear();
  };

  /** Posts one request. On a missed deadline: `restart` for a run, just fail for an open. */
  const send = (msg: Unsent, deadline: number, onOverrun: "restart" | "fail"): Promise<unknown> =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const entry: Pending = { resolve, reject };
      entry.timer = setTimeout(() => {
        if (closed || !pending.has(id)) return;
        pending.delete(id);
        reject(new Overrun());
        if (onOverrun === "restart") restart();
        else worker.terminate();
      }, deadline);
      pending.set(id, entry);
      worker.postMessage({ ...msg, id });
    });

  const start = () => {
    const current = spawn();
    worker = current;
    current.onmessage = ({ data }) => {
      if (current !== worker) return; // a late reply from a terminated worker
      const reply = data as WorkerReply;
      const p = pending.get(reply.id);
      if (!p) return;
      pending.delete(reply.id);
      clearTimeout(p.timer);
      if (reply.ok) p.resolve(reply.value);
      else p.reject(new Error(reply.error));
    };
    current.onerror = () => {
      if (current !== worker) return;
      current.terminate();
      failAll(new Error(CRASHED));
    };
    ready = send({ op: "open", problem }, openDeadlineMs, "fail");
    // A reopen nobody is waiting on yet must not surface as an unhandled
    // rejection; the next run awaits `ready` and handles the failure.
    ready.catch(() => undefined);
  };

  const restart = () => {
    if (closed) return;
    worker.terminate();
    failAll(new Overrun());
    start();
  };

  /** Waits for the drill to be open; if the last (re)open failed, tries one fresh worker. */
  const whenOpen = async () => {
    try {
      await ready;
    } catch {
      if (closed) throw new Error("This drill is closed.");
      worker.terminate();
      start();
      await ready;
    }
  };

  start();
  try {
    await ready!;
  } catch (e) {
    closed = true;
    worker!.terminate();
    throw e instanceof Overrun ? new Error("The practice engine took too long to load.") : e;
  }

  // One run at a time, as in the in-process runner: a run queued behind a
  // stopped one goes to the fresh worker once it has reopened the drill.
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(task: () => Promise<T>): Promise<T> => {
    const next = queue.then(task, task);
    queue = next.catch(() => undefined);
    return next;
  };

  const explain = (e: unknown, ms: number) =>
    e instanceof Overrun ? stopped(ms) : e instanceof Error ? e.message : String(e);

  const run = (src: string) =>
    serial(async (): Promise<DbRun> => {
      try {
        await whenOpen();
        return (await send({ op: "run", src }, deadlineMs, "restart")) as DbRun;
      } catch (e) {
        return { ok: false, error: explain(e, deadlineMs) };
      }
    });

  // A check runs the reference and the answer, so it gets two runs' time.
  const check = (src: string) =>
    serial(async (): Promise<{ run: DbRun; verdict: DbVerdict }> => {
      try {
        await whenOpen();
        return (await send({ op: "check", src }, 2 * deadlineMs, "restart")) as { run: DbRun; verdict: DbVerdict };
      } catch (e) {
        const error = explain(e, 2 * deadlineMs);
        return { run: { ok: false, error }, verdict: { match: false, reason: error } };
      }
    });

  return {
    run,
    check,
    close: async () => {
      closed = true;
      worker.terminate();
      failAll(new Error("This drill is closed."));
    },
  };
}
