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
 * thread, gives every run a deadline. When one is missed the worker is
 * terminated (the only way to stop wasm mid-loop), a fresh worker reopens the
 * same drill, and the member gets the reason in words.
 *
 * Takes the worker factory as an argument so the logic is testable without a
 * browser (`tests/drill/db-guard.test.ts`).
 */

export const RUN_DEADLINE_MS = 5_000;

/** The slice of `Worker` this proxy uses. */
export interface WorkerLike {
  postMessage(message: unknown): void;
  terminate(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
}

type Unsent = { op: "open"; problem: DbProblem } | { op: "run"; src: string } | { op: "check"; src: string };

export type WorkerRequest = Unsent & { id: number };

export type WorkerReply = { id: number; ok: true; value: unknown } | { id: number; ok: false; error: string };

class Overrun extends Error {}

const stopped = (ms: number) =>
  `Stopped after ${Math.round(ms / 1000)} seconds — the query was still running. A recursive query needs a condition that ends it. The tables have been reset.`;

export async function guardedSession(
  problem: DbProblem,
  spawn: () => WorkerLike,
  deadlineMs: number = RUN_DEADLINE_MS,
): Promise<DbSession> {
  let worker: WorkerLike;
  let nextId = 1;
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>();
  let ready: Promise<unknown>;

  const send = (msg: Unsent, deadline?: number): Promise<unknown> =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      let timer: ReturnType<typeof setTimeout> | undefined;
      pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      if (deadline !== undefined) {
        timer = setTimeout(() => {
          pending.delete(id);
          reject(new Overrun());
          restart();
        }, deadline);
      }
      worker.postMessage({ ...msg, id });
    });

  const start = () => {
    worker = spawn();
    worker.onmessage = ({ data }) => {
      const reply = data as WorkerReply;
      const p = pending.get(reply.id);
      if (!p) return;
      pending.delete(reply.id);
      if (reply.ok) p.resolve(reply.value);
      else p.reject(new Error(reply.error));
    };
    ready = send({ op: "open", problem });
    // A reopen nobody is waiting on yet must not surface as an unhandled rejection;
    // the next run awaits `ready` and reports the failure itself.
    ready.catch(() => undefined);
  };

  const restart = () => {
    worker.terminate();
    for (const p of pending.values()) p.reject(new Overrun());
    pending.clear();
    start();
  };

  start();
  await ready!;

  // One run at a time, as in the in-process runner: a run queued behind a
  // stopped one goes to the fresh worker once it has reopened the drill.
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(task: () => Promise<T>): Promise<T> => {
    const next = queue.then(task, task);
    queue = next.catch(() => undefined);
    return next;
  };

  const run = (src: string) =>
    serial(async (): Promise<DbRun> => {
      try {
        await ready;
        return (await send({ op: "run", src }, deadlineMs)) as DbRun;
      } catch (e) {
        return { ok: false, error: e instanceof Overrun ? stopped(deadlineMs) : (e as Error).message };
      }
    });

  // A check runs the reference and the answer, so it gets two runs' time.
  const check = (src: string) =>
    serial(async (): Promise<{ run: DbRun; verdict: DbVerdict }> => {
      try {
        await ready;
        return (await send({ op: "check", src }, 2 * deadlineMs)) as { run: DbRun; verdict: DbVerdict };
      } catch (e) {
        const error = e instanceof Overrun ? stopped(2 * deadlineMs) : (e as Error).message;
        return { run: { ok: false, error }, verdict: { match: false, reason: error } };
      }
    });

  return {
    run,
    check,
    close: async () => {
      worker.terminate();
      pending.clear();
    },
  };
}
