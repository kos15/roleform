import { describe, expect, it } from "vitest";
import {
  lazyStageState,
  lazyStageUrl,
  nextFire,
  parseLazyStage,
  stagesSettled,
  type LazyStageMarkers,
} from "@/lib/domain/lazy-stages";

const NOW = Date.parse("2026-12-15T10:00:00Z");
const STALE = 360_000;
const base: LazyStageMarkers = {
  status: "ready",
  runningAt: null,
  prepGeneratedAt: null,
  prepFailedAt: null,
  learningGeneratedAt: null,
  learningFailedAt: null,
};

describe("lazyStageState", () => {
  it("generated wins over a live claim", () => {
    expect(lazyStageState({ ...base, prepGeneratedAt: new Date(), runningAt: new Date(NOW) }, "prep", NOW, STALE)).toBe("generated");
  });
  it("failed wins over running", () => {
    expect(lazyStageState({ ...base, prepFailedAt: new Date(), runningAt: new Date(NOW - 1000) }, "prep", NOW, STALE)).toBe("failed");
  });
  it("a live claim on a ready analysis is running, for either stage", () => {
    const row = { ...base, runningAt: new Date(NOW - 1000) };
    expect(lazyStageState(row, "prep", NOW, STALE)).toBe("running");
    expect(lazyStageState(row, "learning", NOW, STALE)).toBe("running");
  });
  it("a stale claim is not running", () => {
    expect(lazyStageState({ ...base, runningAt: new Date(NOW - STALE - 1) }, "prep", NOW, STALE)).toBe("not_started");
  });
  it("a claim on a non-ready analysis is not a lazy claim", () => {
    expect(lazyStageState({ ...base, status: "parsing", runningAt: new Date(NOW) }, "prep", NOW, STALE)).toBe("not_started");
  });
  it("nothing recorded is not_started", () => {
    expect(lazyStageState(base, "prep", NOW, STALE)).toBe("not_started");
  });
});

describe("stagesSettled", () => {
  const d = new Date(NOW);
  it("both stages settled, either way", () => {
    expect(stagesSettled({ ...base, prepFailedAt: d, learningGeneratedAt: d })).toBe(true);
  });
  it("one stage open", () => {
    expect(stagesSettled({ ...base, prepGeneratedAt: d })).toBe(false);
  });
});

describe("parseLazyStage", () => {
  it("accepts exactly the two stage names", () => {
    expect(parseLazyStage("prep")).toBe("prep");
    expect(parseLazyStage("learning")).toBe("learning");
    for (const bad of ["Prep", "", null]) expect(parseLazyStage(bad)).toBeNull();
  });
});

describe("lazyStageUrl", () => {
  it("builds the route url", () => {
    expect(lazyStageUrl("a1", "prep", false)).toBe("/api/analyze/a1?stage=prep");
    expect(lazyStageUrl("a1", "learning", true)).toBe("/api/analyze/a1?stage=learning&retry=1");
  });
});

describe("nextFire", () => {
  it("fires once on not_started; an unchanged repeat (StrictMode) does not fire again", () => {
    const first = nextFire("not_started", false);
    expect(first).toEqual({ fire: true, fired: true });
    expect(nextFire("not_started", first.fired).fire).toBe(false);
  });
  it("re-arms when the state leaves not_started, so a released claim fires again", () => {
    let fired = nextFire("not_started", false).fired;
    fired = nextFire("running", fired).fired;
    expect(fired).toBe(false);
    expect(nextFire("not_started", fired).fire).toBe(true);
    expect(nextFire("failed", true)).toEqual({ fire: false, fired: false });
  });
});
