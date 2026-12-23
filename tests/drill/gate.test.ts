import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gate } from "@/lib/drill/gate";

/** F36 — how many sandboxes may run at once, and how long the next one waits. */
describe("the gate in front of the sandbox", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("lets a few in, and the next one as soon as somebody leaves, in order", async () => {
    const enter = gate(2);
    const [a, b] = await Promise.all([enter(1_000), enter(1_000)]);
    const got: string[] = [];
    const c = enter(1_000).then((leave) => (got.push("c"), leave));
    void enter(1_000).then(() => got.push("d"));
    await vi.advanceTimersByTimeAsync(500);
    expect(got).toEqual([]);
    a!();
    a!(); // leaving twice frees one place, not two
    await vi.advanceTimersByTimeAsync(0);
    expect(got).toEqual(["c"]);
    (await c)!();
    b!();
    await vi.advanceTimersByTimeAsync(0);
    expect(got).toEqual(["c", "d"]);
  });

  it("gives up after the wait, and does not hold the place it never took", async () => {
    const enter = gate(1);
    const leave = await enter(1_000);
    const late = enter(1_000);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await late).toBeNull();
    leave!();
    expect(await enter(0)).not.toBeNull();
  });
});
