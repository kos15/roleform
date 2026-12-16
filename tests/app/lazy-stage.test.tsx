import { describe, expect, it, vi } from "vitest";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { LazyStage } from "@/components/lazy-stage";

(globalThis as { React?: typeof React }).React = React;
const fetchMock = vi.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

const copy = {
  pendingTitle: "Drawing it",
  pending: "Written the first time you open this tab.",
  failedTitle: "It did not generate",
  failed: "Try again.",
  retryLabel: "Generate it",
};
const html = (state: "failed" | "running" | "not_started") =>
  renderToStaticMarkup(createElement(LazyStage, { analysisId: "a1", stage: "prep", state, copy }));

describe("LazyStage", () => {
  it("a failed stage offers the retry", () => {
    const out = html("failed");
    expect(out).toContain("It did not generate");
    expect(out).toContain("Generate it");
  });
  it("a running stage shows the pending card", () => {
    const out = html("running");
    expect(out).toContain("Drawing it");
    expect(out).toContain('role="status"');
  });
  it("not_started shows pending and does not fetch on the server", () => {
    expect(html("not_started")).toContain("Drawing it");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
