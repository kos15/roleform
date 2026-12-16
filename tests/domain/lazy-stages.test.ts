import { describe, expect, it } from "vitest";
import {
  lazyStageState,
  lazyStageUrl,
  nextFire,
  parseLazyStage,
  RETRY_COOLDOWN_MS,
  startFailureMessage,
  retryTooSoon,
  stageGenerated,
  stageSettled,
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

describe("settled by rows (deploy race)", () => {
  const d = new Date(NOW);
  const none = { questions: false, learningPlan: false };
  it("prep rows settle prep, learning rows settle learning, with no marker", () => {
    expect(stageSettled(base, "prep")).toBe(false);
    expect(stageSettled(base, "prep", { ...none, questions: true })).toBe(true);
    expect(stageSettled(base, "learning", { ...none, questions: true })).toBe(false);
    expect(stageSettled(base, "learning", { ...none, learningPlan: true })).toBe(true);
  });
  it("an old-code run's rows count for the roadmap gate", () => {
    expect(stagesSettled(base, { questions: true, learningPlan: true })).toBe(true);
    expect(stagesSettled({ ...base, prepGeneratedAt: d }, { ...none, learningPlan: true })).toBe(true);
    expect(stagesSettled({ ...base, prepGeneratedAt: d }, none)).toBe(false);
  });
});

describe("retryTooSoon", () => {
  it("refuses a retry while the failed marker is under the cooldown", () => {
    expect(RETRY_COOLDOWN_MS).toBe(10_000);
    expect(retryTooSoon({ ...base, prepFailedAt: new Date(NOW - 9_999) }, "prep", NOW)).toBe(true);
    expect(retryTooSoon({ ...base, prepFailedAt: new Date(NOW - 10_000) }, "prep", NOW)).toBe(false);
  });
  it("reads the named stage's marker; no marker is never too soon", () => {
    const row = { ...base, prepFailedAt: new Date(NOW - 1000) };
    expect(retryTooSoon(row, "learning", NOW)).toBe(false);
    expect(retryTooSoon(base, "prep", NOW)).toBe(false);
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

describe("stageGenerated", () => {
  const d = new Date(NOW);
  const none = { questions: false, learningPlan: false };
  it("the marker or the rows; a failure is not generated", () => {
    expect(stageGenerated(base, "learning", none)).toBe(false);
    expect(stageGenerated({ ...base, learningFailedAt: d }, "learning", none)).toBe(false);
    expect(stageGenerated({ ...base, learningGeneratedAt: d }, "learning", none)).toBe(true);
    expect(stageGenerated(base, "learning", { ...none, learningPlan: true })).toBe(true);
    expect(stageGenerated(base, "prep", { ...none, questions: true })).toBe(true);
  });
});

describe("startFailureMessage", () => {
  it("a 429 shows the server's own message", () => {
    expect(startFailureMessage(429, { error: "Give it a moment before trying again." })).toBe("Give it a moment before trying again.");
  });
  it("a 429 with no readable body falls back to the same words", () => {
    expect(startFailureMessage(429, {})).toBe("Give it a moment before trying again.");
  });
  it("a 402 shows the wall's message, or a plain fallback", () => {
    expect(startFailureMessage(402, { error: { message: "Out of tokens" } })).toBe("Out of tokens");
    expect(startFailureMessage(402, {})).toBe("Your limit is used up for now.");
  });
  it("any other failure is the generic line", () => {
    expect(startFailureMessage(500, {})).toBe("We couldn’t start this. Try again in a moment.");
  });
});
