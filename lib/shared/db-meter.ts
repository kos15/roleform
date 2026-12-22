/**
 * How long one request waited on the database, and in how many turns. PURE.
 *
 * Total query time hides the problem worth fixing: nine queries sent together
 * cost one round trip, nine in a row cost nine. So the meter adds up only the
 * time during which at least one query was in flight, and counts a `wait` each
 * time the request goes from none to one. Numbers only, never SQL (N7).
 */

/** Above this, the request is worth a line in the log. */
export const SLOW_DB_MS = 300;

export class DbMeter {
  private inFlight = 0;
  private since = 0;
  private queries = 0;
  private waits = 0;
  private ms = 0;

  constructor(private readonly now: () => number = () => performance.now()) {}

  /** Call when a query is sent; call the returned function when it settles. */
  start(): () => void {
    this.queries++;
    if (this.inFlight++ === 0) {
      this.waits++;
      this.since = this.now();
    }
    let open = true;
    return () => {
      if (!open) return;
      open = false;
      if (--this.inFlight === 0) this.ms += this.now() - this.since;
    };
  }

  summary(): { queries: number; waits: number; ms: number } {
    return { queries: this.queries, waits: this.waits, ms: Math.round(this.ms) };
  }

  /** One line for a slow request, or null when there is nothing to say. */
  slowLine(): string | null {
    const { ms, queries } = this.summary();
    return ms >= SLOW_DB_MS ? `[perf] slow db: ${ms}ms waiting on ${queries} ${queries === 1 ? "query" : "queries"}` : null;
  }
}
