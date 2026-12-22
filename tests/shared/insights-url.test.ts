import { expect, it } from "vitest";
import { scrubInsightsUrl } from "@/lib/shared/insights-url";

it("speed insights never learns a row's id or a query string (N7)", () => {
  expect(scrubInsightsUrl("https://roleform.koustubh.org/analysis/7b0c1f52-2f0e-4c1e-9d6b-0a4a3d1f9b11/prep?focus=x#y")).toBe(
    "https://roleform.koustubh.org/analysis/[id]/prep",
  );
  expect(scrubInsightsUrl("https://roleform.koustubh.org/pricing?promo=DIWALI")).toBe("https://roleform.koustubh.org/pricing");
  expect(scrubInsightsUrl("https://roleform.koustubh.org/practice/two-sum")).toBe("https://roleform.koustubh.org/practice/two-sum");
  expect(scrubInsightsUrl("not a url")).toBeNull();
});
