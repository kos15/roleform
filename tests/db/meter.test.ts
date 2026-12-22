import { beforeEach, describe, expect, it, vi } from "vitest";

// Outside a render React's `cache` remembers nothing, which is what Vitest has.
const h = vi.hoisted(() => ({ now: 0, op: null as unknown as (a: { args: unknown; query: (a: unknown) => Promise<unknown> }) => Promise<unknown> }));
vi.mock("next/server", () => ({ after: () => { throw new Error("no request"); } }));

import { metered } from "@/lib/db/meter";

describe("metered", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  beforeEach(() => {
    warn.mockClear(); h.now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => h.now);
    metered({ $extends: (e: { query: { $allOperations: typeof h.op } }) => { h.op = e.query.$allOperations; return {}; } } as never);
  });
  it("hands back the query's own answer, and its own error", async () => {
    expect(await h.op({ args: 1, query: async (a) => [a] })).toEqual([1]);
    const boom = new Error("P2002");
    await expect(h.op({ args: 1, query: async () => { throw boom; } })).rejects.toBe(boom);
    expect(warn).not.toHaveBeenCalled();
  });
  it("logs a slow query in an action or the analysis run once it has finished", async () => {
    await h.op({ args: { email: "a@b.c" }, query: async () => { h.now = 640; } });
    expect(warn.mock.calls).toEqual([["[perf] slow db: 640ms waiting on 1 query"]]);
  });
});
