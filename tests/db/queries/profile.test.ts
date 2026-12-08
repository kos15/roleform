import { beforeEach, describe, expect, it, vi } from "vitest";

const tx = vi.hoisted(() => ({
  masterProfile: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
  },
  experienceBullet: { createMany: vi.fn(), updateMany: vi.fn() },
}));
const db = vi.hoisted(() => ({
  $transaction: vi.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
}));
vi.mock("@/lib/db", () => ({ db }));

import { commitProfile } from "@/lib/db/queries/profile";
import type { StoredResume } from "@/lib/ai/schemas/resume-json";

const RESUME = {
  basics: { name: "A", profiles: [] },
  work: [{ name: "Co", position: "Eng", startDate: "2020-01", highlights: ["Shipped X", "Cut Y"] }],
  projects: [],
  volunteer: [],
  education: [],
  skills: [{ name: "TypeScript", keywords: [] }],
} as unknown as StoredResume;

beforeEach(() => {
  vi.clearAllMocks();
  tx.masterProfile.create.mockResolvedValue({ id: "new" });
  tx.masterProfile.update.mockResolvedValue({});
  tx.experienceBullet.createMany.mockResolvedValue({ count: 2 });
  tx.experienceBullet.updateMany.mockResolvedValue({ count: 3 });
});

describe("commitProfile", () => {
  it("never deletes a profile: analyses reference it with onDelete Restrict (prod P2003)", async () => {
    tx.masterProfile.findFirst.mockResolvedValue({ id: "old" });
    const out = await commitProfile({ clerkUserId: "user_1", resume: RESUME, sourceDocumentId: null });

    expect(tx.masterProfile.deleteMany).not.toHaveBeenCalled();
    expect(tx.masterProfile.create).not.toHaveBeenCalled();
    expect(out.profileId).toBe("old");
    expect(out.bulletCount).toBe(2);
  });

  it("re-import retires the old bullets (never deletes them, N1) and hangs new ones off the same profile", async () => {
    tx.masterProfile.findFirst.mockResolvedValue({ id: "old" });
    await commitProfile({ clerkUserId: "user_1", resume: RESUME, sourceDocumentId: "doc" });

    const retire = tx.experienceBullet.updateMany.mock.calls[0][0];
    expect(retire.where).toEqual({ clerkUserId: "user_1", profileId: "old", retiredAt: null });
    expect(retire.data.retiredAt).toBeInstanceOf(Date);

    const rows = tx.experienceBullet.createMany.mock.calls[0][0].data;
    expect(rows.every((r: { profileId: string }) => r.profileId === "old")).toBe(true);

    const update = tx.masterProfile.update.mock.calls[0][0];
    expect(update.where).toEqual({ id: "old" });
  });

  it("locks the profile row before retiring, so two re-imports cannot both leave live bullets (neji)", async () => {
    tx.masterProfile.findFirst.mockResolvedValue({ id: "old" });
    await commitProfile({ clerkUserId: "user_1", resume: RESUME, sourceDocumentId: null });
    const lock = tx.masterProfile.update.mock.invocationCallOrder[0];
    const retire = tx.experienceBullet.updateMany.mock.invocationCallOrder[0];
    expect(lock).toBeLessThan(retire);
  });

  it("the last write maps every new bullet path to its new id", async () => {
    tx.masterProfile.findFirst.mockResolvedValue({ id: "old" });
    await commitProfile({ clerkUserId: "user_1", resume: RESUME, sourceDocumentId: null });
    const rows = tx.experienceBullet.createMany.mock.calls[0][0].data as { id: string }[];
    const last = tx.masterProfile.update.mock.calls.at(-1)![0];
    expect(last.data.resumeJson.x_roleform.bulletIds).toEqual({
      "work.0.highlights.0": rows[0].id,
      "work.0.highlights.1": rows[1].id,
    });
  });

  it("first import creates the profile", async () => {
    tx.masterProfile.findFirst.mockResolvedValue(null);
    const out = await commitProfile({ clerkUserId: "user_1", resume: RESUME, sourceDocumentId: null });
    expect(tx.masterProfile.create).toHaveBeenCalledTimes(1);
    expect(tx.experienceBullet.updateMany).not.toHaveBeenCalled();
    expect(out.profileId).toBe("new");
  });
});
