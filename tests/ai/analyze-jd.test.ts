import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/agents/define", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/ai/agents/define")>()), runAgent: vi.fn() }));
vi.mock("@/lib/ai/typesafe/jev", () => ({ jevAsk: vi.fn(async () => null), noulOf: vi.fn() }));
vi.mock("@/lib/db/queries/jd-cache", () => ({ readJdCache: vi.fn(), recordJdCacheHit: vi.fn(), writeJdCache: vi.fn(), jdCacheOwnerExists: vi.fn() }));

import * as define from "@/lib/ai/agents/define";
import * as cache from "@/lib/db/queries/jd-cache";
import { postingReader } from "@/lib/ai/agents/posting-reader";
import { MODELS } from "@/lib/ai/openai/models";
import { PROMPT_VERSIONS } from "@/lib/ai/system-prompts";
import { analyzeJd } from "@/lib/ai/services/analyze-jd";
import { JD_MAX_CHARS } from "@/lib/domain/guardrails";

const runAgent = define.runAgent as unknown as ReturnType<typeof vi.fn>;
const readJdCache = cache.readJdCache as unknown as ReturnType<typeof vi.fn>;
const recordJdCacheHit = cache.recordJdCacheHit as unknown as ReturnType<typeof vi.fn>;
const writeJdCache = cache.writeJdCache as unknown as ReturnType<typeof vi.fn>;
const jdCacheOwnerExists = cache.jdCacheOwnerExists as unknown as ReturnType<typeof vi.fn>;

const POSTING =
  "Senior Backend Engineer at Acme.\n\nYou will own the payments API.\n\nRequirements:\n- 5+ years of Go in production\n- Experience with PostgreSQL at scale";
const META = { company: "Acme", title: "Senior Backend Engineer", location: "", seniority: "senior", employmentType: "unstated", language: "en", isJobPosting: true } as const;
const ANALYSIS = {
  meta: META,
  requirements: [
    { kind: "hard_skill", text: "Go in production", necessity: "required", skillName: "Go", mentionCount: 1, evidenceQuote: "5+ years of Go in production" },
    { kind: "hard_skill", text: "PostgreSQL at scale", necessity: "required", skillName: "PostgreSQL", mentionCount: 1, evidenceQuote: "Experience with PostgreSQL at scale" },
  ],
  usedRegions: ["Requirements"],
};
const H = "a".repeat(64);
const KEY = { textHash: H, promptVersion: PROMPT_VERSIONS.analyzeJd, model: MODELS[postingReader.model] };
const args = { clerkUserId: "u", analysisId: "an1", rawText: POSTING, contentHash: H };
const DAY = 86_400_000;

beforeEach(() => {
  vi.clearAllMocks();
  jdCacheOwnerExists.mockResolvedValue(true);
  runAgent.mockResolvedValue({ ok: true, value: { value: ANALYSIS, aiRunId: "run1" } });
});

describe("analyzeJd with the shared cache", () => {
  it("a fresh hit returns the cached reading with no model call and no ai_runs row", async () => {
    readJdCache.mockResolvedValue({ id: "e1", result: ANALYSIS, createdAt: new Date() });
    const r = await analyzeJd(args);
    expect(r).toEqual({ ok: true, value: { analysis: ANALYSIS, truncated: false, aiRunId: null, cached: true } });
    expect(runAgent).not.toHaveBeenCalled();
    expect(readJdCache).toHaveBeenCalledWith(KEY);
    expect(recordJdCacheHit).toHaveBeenCalledWith("e1", expect.any(Date));
    expect(writeJdCache).not.toHaveBeenCalled();
  });
  it("a hit logs a count only", async () => {
    readJdCache.mockResolvedValue({ id: "e1", result: ANALYSIS, createdAt: new Date() });
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await analyzeJd(args);
    expect(info).toHaveBeenCalledWith("[jd-cache] hit requirements=2");
    const logged = JSON.stringify([info.mock.calls, warn.mock.calls]);
    expect(logged).not.toContain("Acme");
    expect(logged).not.toContain("Go");
    info.mockRestore();
    warn.mockRestore();
  });
  it("truncated is computed from this member's text on a hit", async () => {
    readJdCache.mockResolvedValue({ id: "e1", result: ANALYSIS, createdAt: new Date() });
    const r = await analyzeJd({ ...args, rawText: POSTING + "\n\n" + "x".repeat(JD_MAX_CHARS) });
    expect(r.ok && r.value).toMatchObject({ cached: true, truncated: true });
  });
  it("a 31-day-old entry is a miss and is overwritten", async () => {
    readJdCache.mockResolvedValue({ id: "e1", result: ANALYSIS, createdAt: new Date(Date.now() - 31 * DAY) });
    const r = await analyzeJd(args);
    expect(runAgent).toHaveBeenCalledTimes(1);
    expect(r.ok && r.value).toMatchObject({ cached: false, aiRunId: "run1" });
    expect(writeJdCache).toHaveBeenCalledWith(KEY, ANALYSIS, expect.any(Date));
  });
  it("an entry that no longer parses is a miss and is overwritten", async () => {
    readJdCache.mockResolvedValue({ id: "e1", result: { junk: true }, createdAt: new Date() });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = await analyzeJd(args);
    expect(warn).toHaveBeenCalledWith("[jd-cache] unusable entry");
    expect(recordJdCacheHit).not.toHaveBeenCalled();
    expect(runAgent).toHaveBeenCalledTimes(1);
    expect(r.ok && r.value.cached).toBe(false);
    expect(writeJdCache).toHaveBeenCalledWith(KEY, ANALYSIS, expect.any(Date));
    warn.mockRestore();
  });
  it("a cached quote absent from this member's text is a miss", async () => {
    const bad = { ...ANALYSIS, requirements: [{ ...ANALYSIS.requirements[0], evidenceQuote: "Kubernetes operators in anger" }, ANALYSIS.requirements[1]] };
    readJdCache.mockResolvedValue({ id: "e1", result: bad, createdAt: new Date() });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = await analyzeJd(args);
    expect(runAgent).toHaveBeenCalled();
    expect(r.ok && r.value.cached).toBe(false);
    expect(recordJdCacheHit).not.toHaveBeenCalled();
    expect(writeJdCache).toHaveBeenCalledWith(KEY, ANALYSIS, expect.any(Date));
    warn.mockRestore();
  });
  it("a cached entry whose meta is not shareable is a miss, even though it parses and its quotes match", async () => {
    const unshareable = { ...ANALYSIS, meta: { ...META, language: "other" } };
    readJdCache.mockResolvedValue({ id: "e1", result: unshareable, createdAt: new Date() });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = await analyzeJd(args);
    expect(recordJdCacheHit).not.toHaveBeenCalled();
    expect(runAgent).toHaveBeenCalledTimes(1);
    expect(r.ok && r.value).toMatchObject({ cached: false, analysis: ANALYSIS });
    warn.mockRestore();
  });
  it("a run whose analysis was deleted meanwhile does not write the cache", async () => {
    readJdCache.mockResolvedValue(null);
    jdCacheOwnerExists.mockResolvedValue(false);
    const r = await analyzeJd(args);
    expect(jdCacheOwnerExists).toHaveBeenCalledWith("u", "an1");
    expect(writeJdCache).not.toHaveBeenCalled();
    expect(r.ok && r.value.cached).toBe(false);
  });
  it("a run whose analysis still exists writes the cache", async () => {
    readJdCache.mockResolvedValue(null);
    await analyzeJd(args);
    expect(writeJdCache).toHaveBeenCalledWith(KEY, ANALYSIS, expect.any(Date));
  });
  it.each([[{ isJobPosting: false, language: "en" }], [{ isJobPosting: true, language: "other" }]])(
    "a miss that is not an English posting is never written (%j)",
    async (m) => {
      readJdCache.mockResolvedValue(null);
      runAgent.mockResolvedValue({ ok: true, value: { value: { ...ANALYSIS, meta: { ...META, ...m } }, aiRunId: "run1" } });
      await analyzeJd(args);
      expect(writeJdCache).not.toHaveBeenCalled();
    },
  );
  it("contentHash null never touches the cache", async () => {
    await analyzeJd({ ...args, contentHash: null });
    expect(readJdCache).not.toHaveBeenCalled();
    expect(writeJdCache).not.toHaveBeenCalled();
    expect(runAgent).toHaveBeenCalled();
  });
  it("an agent error passes through and nothing is written", async () => {
    readJdCache.mockResolvedValue(null);
    const error = { ok: false, error: { code: "schema_invalid", message: "x" } };
    runAgent.mockResolvedValue(error);
    expect(await analyzeJd(args)).toEqual(error);
    expect(writeJdCache).not.toHaveBeenCalled();
  });
});
