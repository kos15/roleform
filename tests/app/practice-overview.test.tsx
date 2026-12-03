import { describe, it } from "vitest";
import assert from "node:assert/strict";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PracticeOverview } from "@/app/(app)/analysis/[id]/prep/practice/practice-overview";
import { filesUnder, sourceOf } from "../structure/files";

(globalThis as { React?: typeof React }).React = React;

const has = (html: string, s: string) => assert.ok(html.includes(s), `missing "${s}"`);
const lacks = (html: string, s: string) => assert.ok(!html.includes(s), `unexpected "${s}"`);
const count = (html: string, s: string) => html.split(s).length - 1;

const qs = [
  { id: "q1", type: "technical", text: "Shard it?" },
  { id: "q2", type: "technical", text: "Cache it?" },
  { id: "q3", type: "gap", text: "Kafka?" },
  { id: "q4", type: "behavioral", text: "Conflict?" },
];
const atts = [
  { id: "a1", questionId: "q1", rating: "nailed", createdAt: "2026-12-03T09:00:00Z" },
  { id: "a2", questionId: "q2", rating: "weak", createdAt: "2026-12-02T09:00:00Z" },
  { id: "a3", questionId: "q4", rating: "shaky", createdAt: "2026-12-03T10:00:00Z" },
];
const render = (o = {}) =>
  renderToStaticMarkup(
    createElement(PracticeOverview, {
      questions: qs,
      attempts: atts,
      timeZone: "UTC",
      now: new Date("2026-12-03T12:00:00Z"),
      ...o,
    } as never),
  );

describe("PracticeOverview", () => {
  it("a pill per question, coloured by its current rating", () => {
    const h = render();
    for (const r of ["nailed", "weak", "shaky", "none"]) assert.equal(count(h, `data-rating="${r}"`), 1, r);
  });
  it("rows by type with n of m nailed, and the overall count", () => {
    const h = render();
    has(h, "1 of 2 nailed");
    has(h, "0 of 1 nailed");
    has(h, "1 of 4 nailed");
  });
  it("weakest areas in counts", () => {
    const h = render();
    has(h, "Weakest areas");
    has(h, "Technical — 1 weak · 0 shaky");
    has(h, "Behavioural — 0 weak · 1 shaky");
  });
  it("56 heat cells and the streak", () => {
    const h = render();
    assert.equal(count(h, "data-day="), 56);
    has(h, "2-day streak");
    has(h, "3 reps in the last 8 weeks");
  });
  it("never a percentage", () => lacks(render(), "%"));
  it("the CTA only when there is somewhere to go", () => {
    lacks(render(), "Start a timed session");
    has(render({ onStart: () => {} }), "Start a timed session");
  });
  it("the heat map runs on the member's own time zone, not the server's", () => {
    const h = render({
      timeZone: "Asia/Kolkata",
      attempts: [{ id: "a1", questionId: "q1", rating: "nailed", createdAt: "2026-12-03T18:35:00Z" }],
      now: new Date("2026-12-04T03:00:00Z"),
    });
    has(h, 'data-day="2026-12-04" data-level="1"');
  });
  it("pills are non-interactive images without onOpen, buttons with it", () => {
    const quiet = render();
    lacks(quiet, "<button");
    assert.equal(count(quiet, 'role="img" aria-label="Shard it?: Nailed"'), 1);
    const live = render({ onOpen: () => {} });
    assert.equal(count(live, "<button"), 4);
  });
  it("the heat map is one image with a summary label, and says '1 rep'", () => {
    const h = render({
      attempts: [{ id: "a1", questionId: "q1", rating: "nailed", createdAt: "2026-12-03T09:00:00Z" }],
    });
    has(h, 'class="heat mt-3" role="img" aria-label="1 rep in the last 8 weeks"');
    has(h, "1 rep in the last 8 weeks");
    has(h, ": 1 rep\"");
    lacks(h, "1 reps");
  });
  it("practice UI carries no hex colour or pixel radius (N9)", () => {
    for (const f of filesUnder("app/(app)/analysis/[id]/prep/practice")) {
      assert.doesNotMatch(sourceOf(f), /#[0-9a-fA-F]{3,8}\b/, f);
      assert.doesNotMatch(sourceOf(f), /rounded-\[\d+px\]/, f);
    }
  });
});
