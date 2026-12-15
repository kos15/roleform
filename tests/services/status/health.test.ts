import { expect, it, vi } from "vitest";
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("next/cache", () => ({ unstable_cache: <T,>(f: T) => f }));
import { PURPOSE_STAGE } from "@/lib/services/status/health";
it("role tailoring and the summary report under rewriting", () => {
  expect(PURPOSE_STAGE.tailor_role).toBe("rewriting");
  expect(PURPOSE_STAGE.tailor_summary).toBe("rewriting");
});
