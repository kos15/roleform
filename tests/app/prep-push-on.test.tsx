import { expect, it } from "vitest";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PushOn } from "@/app/(app)/analysis/[id]/prep/push-on";

// The component is compiled with the classic JSX transform here, so it looks for a global React.
(globalThis as { React?: typeof React }).React = React;

const render = (followUps: string[], redFlag: string | null) =>
  renderToStaticMarkup(createElement(PushOn, { followUps, redFlag }));

it("shows the follow-ups and the red flag under their headings", () => {
  const html = render(["Why that first?"], "Answers with a definition only");
  for (const s of ["They’ll push on", "Why that first?", "What sinks it", "Answers with a definition only"]) expect(html).toContain(s);
});

it("shows each part only when present", () => {
  expect(render([], null)).toBe("");
  expect(render(["Why that first?"], null)).not.toContain("What sinks it");
  expect(render([], "Answers with a definition only")).not.toContain("push on");
});
