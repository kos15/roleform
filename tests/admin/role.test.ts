import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ clerk: "member", user: { findUnique: vi.fn(), updateMany: vi.fn() } }));
vi.mock("@/lib/db", () => ({ db: { user: h.user } }));
vi.mock("@clerk/nextjs/server", () => ({ clerkClient: vi.fn(), currentUser: async () => ({ publicMetadata: { role: h.clerk } }) }));

import { currentRole } from "@/lib/admin/role";

describe("the role mirror", () => {
  beforeEach(() => { vi.resetAllMocks(); h.clerk = "member"; });

  it("writes nothing when the row already agrees: every signed-in page asks", async () => {
    h.user.findUnique.mockResolvedValue({ role: "member" });
    expect(await currentRole("u")).toBe("member");
    expect(h.user.updateMany).not.toHaveBeenCalled();
  });
  it("brings a row that disagrees up to date before it answers", async () => {
    h.clerk = "admin";
    h.user.findUnique.mockResolvedValue({ role: "member" });
    expect(await currentRole("u")).toBe("admin");
    expect(h.user.updateMany).toHaveBeenCalledWith({ where: { clerkUserId: "u" }, data: { role: "admin" } });
  });
  it("answers from Clerk even when the database fails, or has no row yet", async () => {
    h.clerk = "admin";
    h.user.findUnique.mockRejectedValue(new Error("down"));
    expect(await currentRole("u")).toBe("admin");
    h.user.findUnique.mockResolvedValue(null);
    expect(await currentRole("u")).toBe("admin");
    expect(h.user.updateMany).not.toHaveBeenCalled();
  });
});
