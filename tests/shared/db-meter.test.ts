import { describe, expect, it } from "vitest";
import { DbMeter, SLOW_DB_MS } from "@/lib/shared/db-meter";

/** A meter on a hand-moved clock, so every number is exact. */
function setup() {
  let now = 0;
  const meter = new DbMeter(() => now);
  return { meter, at: (ms: number) => (now = ms) };
}

describe("DbMeter", () => {
  it("counts parallel queries as one wait", () => {
    const { meter, at } = setup();
    const a = meter.start();
    const b = meter.start();
    at(200);
    a();
    at(210);
    b();
    expect(meter.summary()).toEqual({ queries: 2, waits: 1, ms: 210 });
  });
  it("counts back-to-back queries as one wait each, and leaves out the gap between", () => {
    const { meter, at } = setup();
    const a = meter.start();
    at(100);
    a();
    at(150);
    const b = meter.start();
    at(250);
    b();
    expect(meter.summary()).toEqual({ queries: 2, waits: 2, ms: 200 });
  });
  it("ending a query twice changes nothing", () => {
    const { meter, at } = setup();
    const a = meter.start();
    at(10);
    a();
    a();
    expect(meter.summary()).toEqual({ queries: 1, waits: 1, ms: 10 });
  });
  it("reports only a slow request, in numbers alone (N7)", () => {
    const { meter, at } = setup();
    const a = meter.start();
    at(SLOW_DB_MS - 1);
    a();
    expect(meter.slowLine()).toBeNull();
    const b = meter.start();
    at(SLOW_DB_MS + 100);
    b();
    expect(meter.slowLine()).toBe(`[perf] slow db: ${SLOW_DB_MS + 100}ms waiting on 2 queries`);
  });
});
