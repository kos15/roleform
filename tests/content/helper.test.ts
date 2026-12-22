import { expect, it } from "vitest";
import { HELP, helpKeyFor } from "@/lib/content/helper";

it("the helper knows the practice list and every problem page", () => {
  expect(helpKeyFor("/practice")).toBe("practice");
  expect(helpKeyFor("/practice/two-sum")).toBe("practice");
  expect(HELP.practice.tips.some((t) => /desktop/i.test(t.text))).toBe(true);
});
