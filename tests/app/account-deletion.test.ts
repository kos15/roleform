import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  $transaction: vi.fn(async (ops: unknown[]) => ops),
  analysis: { findMany: vi.fn(), deleteMany: vi.fn(() => "analyses") },
  jdCacheEntry: { deleteMany: vi.fn(() => "jd_cache") },
  export: { deleteMany: vi.fn(() => "export") },
  portfolioSite: { deleteMany: vi.fn(() => "portfolio") },
  masterProfile: { deleteMany: vi.fn(() => "profile") },
  sourceDocument: { deleteMany: vi.fn(() => "source") },
  aiRun: { deleteMany: vi.fn(() => "ai_run") },
  contactMessage: { updateMany: vi.fn(() => "contact") },
  user: { deleteMany: vi.fn(() => "user") },
}));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/supabase/storage", () => ({ BUCKET_EXPORTS: "exports", BUCKET_RESUMES: "resume", removePrefix: vi.fn(async () => 0) }));
vi.mock("@/lib/services/auth", () => ({ requireUser: vi.fn(async () => ({ ok: true, value: "user_1" })) }));
vi.mock("@/lib/services/account/name", () => ({ setClerkName: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { deleteAccount } from "@/app/actions/account";
import { deleteEverythingFor } from "@/app/api/webhooks/clerk/delete";

const H1 = "a".repeat(64);
const H2 = "b".repeat(64);

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation(async (ops: unknown[]) => ops);
});

describe("account deletion clears shared JD readings", () => {
  it.each([
    ["deleteAccount", () => deleteAccount()],
    ["deleteEverythingFor", () => deleteEverythingFor("user_1")],
  ])("%s deletes the member's cached readings before their analyses", async (_n, run) => {
    db.analysis.findMany.mockResolvedValue([{ contentHash: H1 }, { contentHash: H2 }]);
    await run();
    expect(db.analysis.findMany).toHaveBeenCalledWith({ where: { clerkUserId: "user_1" }, select: { contentHash: true } });
    expect(db.jdCacheEntry.deleteMany).toHaveBeenCalledWith({ where: { textHash: { in: [H1, H2] } } });
    const ops = db.$transaction.mock.calls[0][0] as string[];
    expect(ops[0]).toBe("jd_cache");
    expect(ops.indexOf("jd_cache")).toBeLessThan(ops.indexOf("analyses"));
    expect(db.analysis.findMany.mock.invocationCallOrder[0]).toBeLessThan(db.analysis.deleteMany.mock.invocationCallOrder[0]);
  });
  it("a member with no analyses matches no cache rows (never an empty where)", async () => {
    db.analysis.findMany.mockResolvedValue([]);
    await deleteEverythingFor("user_1");
    expect(db.jdCacheEntry.deleteMany).toHaveBeenCalledWith({ where: { textHash: { in: [] } } });
  });
});
