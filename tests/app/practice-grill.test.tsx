import { describe, it } from "vitest";
import assert from "node:assert/strict";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RevealPanel } from "@/app/(app)/analysis/[id]/prep/practice/reveal-panel";
import { GradeCard } from "@/app/(app)/analysis/[id]/prep/practice/grade-card";
import { GradeControl } from "@/app/(app)/analysis/[id]/prep/practice/grade-control";
import { PracticeTimer } from "@/app/(app)/analysis/[id]/prep/practice/practice-timer";
import { PrepSwitch } from "@/app/(app)/analysis/[id]/prep/prep-switch";
import { UNBACKED_NOTE } from "@/lib/domain/practice";

(globalThis as { React?: typeof React }).React = React;

const has = (html: string, s: string) => assert.ok(html.includes(s), `missing "${s}"`);
const lacks = (html: string, s: string) => assert.ok(!html.includes(s), `unexpected "${s}"`);
const count = (html: string, s: string) => html.split(s).length - 1;

const Qn = {
  id: "q1",
  type: "technical",
  text: "Shard it?",
  likely: true,
  whyTheyAsk: "50k writes/s.",
  frame: ["F1 point", "F2 point", "F3 point"],
  evidence: ["Sharded the orders table"],
  checkpoints: ["C1 point", "C2 point", "C3 point"],
  followUps: ["What if one shard runs hot?"],
  redFlag: "Answers with a definition only",
  starred: false,
  notes: "",
};
const GRADE = {
  checkpoints: [
    { reading: "Named the shard key", met: true },
    { reading: "Covered rebalancing briefly", met: true },
    { reading: "Never mentioned failure", met: false },
  ],
  hits: ["Clear shard key choice"],
  misses: ["No rebalancing plan"],
  factCorrections: [{ claim: "Postgres shards itself", correction: "Core Postgres does not shard" }],
  unbackedClaims: ["I ran Citus in production"],
  followUp: "What happens when one tenant outgrows its shard?",
  tip: "Open with the shard key and why.",
};

const reveal = (q: object) =>
  renderToStaticMarkup(
    createElement(RevealPanel, {
      question: { ...Qn, ...q },
      ticks: [false, false, false],
      onTick() {},
      rating: null,
      onRate() {},
    } as never),
  );

describe("Grill components", () => {
  it("reveal shows why, frame, pull-from, follow-ups, red flag, three ticks, three ratings", () => {
    const h = reveal({});
    for (const s of [
      "50k writes/s.",
      "F1 point",
      "Pull from",
      "Sharded the orders table",
      "They&#x27;ll push on",
      "What if one shard runs hot?",
      "Red flag",
      "Answers with a definition only",
      "C1 point",
      "C3 point",
      ">Weak<",
      ">Shaky<",
      ">Nailed<",
    ])
      has(h, s);
    assert.equal(count(h, 'type="checkbox"'), 3);
  });
  it("an old question ticks against its frame and hides follow-ups and the red flag", () => {
    const h = reveal({ checkpoints: [], followUps: [], redFlag: null });
    assert.equal(count(h, 'type="checkbox"'), 3);
    assert.ok(h.indexOf("F1 point", h.indexOf("Did your answer")) > 0);
    lacks(h, "They&#x27;ll push on");
    lacks(h, "Red flag");
  });
  it("a gap question never renders an empty Pull from (N2)", () => {
    const h = reveal({ type: "gap", evidence: [] });
    lacks(h, "Pull from");
    has(h, "Position honestly");
  });
  it("grade card: k of 3, quote-only unbacked claims with the fixed note, no score", () => {
    const h = renderToStaticMarkup(
      createElement(GradeCard, { grade: { ...GRADE, rubric: ["R1", "R2", "R3"], rubricSource: "checkpoints" } } as never),
    );
    for (const s of [
      "2 of 3 checkpoints met",
      "R1",
      "No rebalancing plan",
      "I ran Citus in production",
      UNBACKED_NOTE,
      'href="/profile"',
      "Postgres shards itself",
      "Core Postgres does not shard",
      "What happens when one tenant outgrows its shard?",
      "Open with the shard key and why.",
    ])
      has(h, s);
    lacks(h, "%");
    lacks(h, "/10");
    assert.doesNotMatch(h, /\bscore\b/i);
  });
  it("Grade me: hidden when switched off, a wall at cap 0, a button otherwise", () => {
    const g = (grading: object) =>
      renderToStaticMarkup(createElement(GradeControl, { grading, disabled: false, pending: false, onGrade() {} } as never));
    assert.equal(g({ kind: "off" }), "");
    const refused = g({ kind: "refused", message: "Grading is off here.", capWall: { key: "grades" } });
    has(refused, "Grading is off here.");
    has(refused, "See plans");
    lacks(refused, ">Grade me<");
    has(g({ kind: "on" }), ">Grade me<");
  });
  it("a disabled Grade me says how much more to write", () => {
    const h = renderToStaticMarkup(
      createElement(GradeControl, { grading: { kind: "on" }, disabled: true, pending: false, hint: "Write 30 more characters to grade it.", onGrade() {} } as never),
    );
    has(h, "Write 30 more characters to grade it.");
  });
  it("timer ring, clock, presets and recent grades", () => {
    const h = renderToStaticMarkup(
      createElement(PracticeTimer, {
        total: 120,
        left: 120,
        running: false,
        onStart() {},
        onReset() {},
        onPreset() {},
        recent: [{ attemptId: "a1", snippet: "Shard it?", met: 2 }],
      } as never),
    );
    for (const s of ["2:00", "2 min", "5 min", "10 min", "Recent grades", "Shard it?", "2 of 3"]) has(h, s);
    assert.equal(count(h, "<circle"), 2);
  });
  it("the prep switch marks where you are", () => {
    const h = renderToStaticMarkup(createElement(PrepSwitch, { analysisId: "a1", current: "practice" }));
    has(h, 'href="/analysis/a1/prep"');
    has(h, 'href="/analysis/a1/prep/practice"');
    assert.equal(count(h, 'aria-current="page"'), 1);
    assert.ok(h.indexOf('aria-current="page"') > h.indexOf('href="/analysis/a1/prep/practice"') - 80);
  });
});
