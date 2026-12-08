import { openDbSession, type DbSession } from "@/lib/drill/db-runner";
import type { WorkerReply, WorkerRequest } from "@/lib/drill/db-guard";

/**
 * F26.4 — the Web Worker a database drill runs in (spawned by
 * `db-browser.ts`, guarded by `db-guard.ts`). Hosting PGlite here keeps a
 * runaway query off the page's thread: the page stays responsive and the
 * guard can terminate this worker when a run misses its deadline.
 *
 * Messages arrive one at a time (the guard serialises them).
 */

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerReply): void;
  fetch: typeof fetch;
  location: { origin: string };
};

// The bundler starts this worker from a blob: URL, and PGlite fetches its
// wasm and data files by root-relative path (`/_next/static/…`), which has
// nothing to resolve against there. Resolve such paths against the page's origin.
const fetchFromPage = scope.fetch.bind(scope);
scope.fetch = (input, init) => {
  // Not only strings: the bundler's asset reference is a URL-like object whose
  // string form is the root-relative path.
  const path = input instanceof Request ? null : String(input);
  return path?.startsWith("/")
    ? fetchFromPage(new URL(path, scope.location.origin), init)
    : fetchFromPage(input, init);
};

let session: DbSession | null = null;

scope.onmessage = async ({ data }) => {
  try {
    let value: unknown = null;
    if (data.op === "open") {
      await session?.close();
      session = await openDbSession(data.problem);
    } else {
      if (!session) throw new Error("The drill isn't open yet.");
      value = data.op === "run" ? await session.run(data.src) : await session.check(data.src);
    }
    scope.postMessage({ id: data.id, ok: true, value });
  } catch (e) {
    scope.postMessage({ id: data.id, ok: false, error: e instanceof Error ? e.message : String(e) });
  }
};
