import type { DbProblem } from "@/lib/drill/db-bank";
import { guardedSession, type WorkerLike } from "@/lib/drill/db-guard";
import type { DbSession } from "@/lib/drill/db-runner";

/**
 * F26.4 — opens a drill in the browser: the engine in a Web Worker, every run
 * under the guard's deadline. Client-only (it constructs a `Worker`); the
 * page loads it with a dynamic import so nothing here reaches the server.
 */
export function openBrowserSession(problem: DbProblem): Promise<DbSession> {
  return guardedSession(
    problem,
    () => new Worker(new URL("./db-worker.ts", import.meta.url), { type: "module" }) as unknown as WorkerLike,
  );
}
