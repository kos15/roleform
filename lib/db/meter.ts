import "server-only";
import { cache } from "react";
import { after } from "next/server";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { DbMeter } from "@/lib/shared/db-meter";

/**
 * Times every query and logs what waits too long on the database
 * (`[perf] slow db: …`). Vercel's log view puts the route beside each line.
 *
 * `cache` gives a page render one meter, reported when the response is done.
 * Outside a render (a Server Action, a webhook, the analysis run) it remembers
 * nothing, so each query is its own meter and is reported as it finishes: only
 * a single slow query shows there. Counts and milliseconds only (N7).
 */
const requestMeter = cache(() => new DbMeter());

function report(meter: DbMeter) {
  const line = meter.slowLine();
  if (line) console.warn(line);
}

const reportAfterResponse = cache((meter: DbMeter) => {
  try {
    after(() => report(meter));
  } catch {
    // Rendering with no response to follow. Nothing to report on.
  }
});

export function metered(client: PrismaClient): PrismaClient {
  const extended = client.$extends({
    query: {
      async $allOperations({ args, query }) {
        const meter = requestMeter();
        const rendering = requestMeter() === meter;
        if (rendering) reportAfterResponse(meter);
        const end = meter.start();
        try {
          return await query(args);
        } finally {
          end();
          if (!rendering) report(meter);
        }
      },
    },
  });
  // The extension only observes; every method keeps its shape.
  return extended as unknown as PrismaClient;
}
