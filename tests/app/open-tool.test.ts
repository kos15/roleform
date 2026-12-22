import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ userId: "u" as string | null, profile: false, latest: null as string | null }));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: h.userId }) }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(to); }, notFound: () => { throw new Error("404"); } }));
vi.mock("@/lib/db/queries/profile", () => ({ hasProfile: async () => h.profile }));
vi.mock("@/lib/db/queries/analysis", () => ({ latestReadyAnalysisId: async () => h.latest }));

import OpenTool from "@/app/(app)/open/[tool]/page";
const open = (tool: string) => OpenTool({ params: Promise.resolve({ tool }) }).then(() => "stayed", (e: Error) => e.message);

describe("/open/[tool]", () => {
  beforeEach(() => { h.userId = "u"; h.profile = false; h.latest = null; });
  it("sends a visitor home", async () => { h.userId = null; expect(await open("prep")).toBe("/"); });
  it("start: a new member imports a résumé, a returning one pastes a posting", async () => {
    expect(await open("start")).toBe("/onboarding");
    h.profile = true;
    expect(await open("start")).toBe("/analyze");
  });
  it("a tool opens on the newest finished analysis, or where one begins", async () => {
    expect(await open("prep")).toBe("/analyze");
    h.latest = "a1";
    expect(await open("prep")).toBe("/analysis/a1/prep");
  });
  it("anything else is a 404", async () => { h.latest = "a1"; expect(await open("settings")).toBe("404"); });
});
