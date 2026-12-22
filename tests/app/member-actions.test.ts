import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ userId: null as string | null, role: "member", calls: [] as string[] }));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: h.userId }) }));
vi.mock("@/lib/admin/role", () => ({ currentRole: async () => h.role }));
vi.mock("@/lib/services/features", () => ({ featureEnabled: async () => false }));
vi.mock("@/lib/services/account/summary", () => ({ accountSummary: async () => ({ name: "A", initials: "A", line: "Member" }) }));
vi.mock("@/lib/db/queries/plan", () => ({ settlePlan: async (id: string) => { h.calls.push(`settle ${id}`); } }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: async (q: { where: { clerkUserId: string } }) => { h.calls.push(`read ${q.where.clerkUserId}`); return { plan: "pro" }; } } } }));

import { memberBar, memberPlan } from "@/app/actions/member";

describe("what a cached page asks for afterwards", () => {
  beforeEach(() => { h.userId = "u"; h.role = "member"; h.calls = []; });

  it("tells a visitor nothing, and reads nothing", async () => {
    h.userId = null;
    expect(await memberBar()).toBeNull();
    expect(await memberPlan()).toBeNull();
    expect(h.calls).toEqual([]);
  });
  it("sends the Admin link to an admin only", async () => {
    expect((await memberBar())?.extraLinks).toEqual([]);
    h.role = "admin";
    expect((await memberBar())?.extraLinks.map((l) => l.href)).toEqual(["/admin"]);
  });
  it("carries the Jobs switch", async () => expect((await memberBar())?.jobs).toBe(false));
  it("settles a lapsed plan before it reads one (F23)", async () => {
    expect(await memberPlan()).toBe("pro");
    expect(h.calls).toEqual(["settle u", "read u"]);
  });
});
