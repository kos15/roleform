import { describe, expect, it } from "vitest";
import { JD_CACHE_TTL_MS, isFresh, isShareable, jdCacheKey } from "@/lib/domain/jd-cache";

const NOW = new Date("2026-12-15T12:00:00Z");
const DAY = 86_400_000;
const H = "a".repeat(64);

describe("jd-cache", () => {
  it("TTL is 30 days", () => expect(JD_CACHE_TTL_MS).toBe(30 * DAY));
  it("fresh just inside 30 days, stale at exactly 30", () => {
    expect(isFresh(new Date(NOW.getTime() - 30 * DAY + 1), NOW)).toBe(true);
    expect(isFresh(new Date(NOW.getTime() - 30 * DAY), NOW)).toBe(false);
    expect(isFresh(NOW, NOW)).toBe(true);
  });
  it("key carries all three parts", () =>
    expect(jdCacheKey(H, "analyze-jd@4", "gpt-6-luna")).toEqual({ textHash: H, promptVersion: "analyze-jd@4", model: "gpt-6-luna" }));
  it.each([[null], ["A".repeat(64)], ["a".repeat(63)], ["g".repeat(64)]])("hash %j → null", (h) =>
    expect(jdCacheKey(h, "analyze-jd@4", "gpt-6-luna")).toBeNull());
  it("empty version or model → null", () => {
    expect(jdCacheKey(H, "", "m")).toBeNull();
    expect(jdCacheKey(H, "v", "")).toBeNull();
  });
  it("only an English job posting is shareable", () => {
    expect(isShareable({ isJobPosting: true, language: "en" })).toBe(true);
    expect(isShareable({ isJobPosting: false, language: "en" })).toBe(false);
    expect(isShareable({ isJobPosting: true, language: "other" })).toBe(false);
  });
});
