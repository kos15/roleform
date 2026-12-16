import "server-only";
import { runAgent } from "../agents/define";
import { postingReader } from "../agents/posting-reader";
import { MODELS } from "../openai/models";
import { JdAnalysisSchema, type JdAnalysis } from "../schemas/jd-analysis";
import { jdCacheOwnerExists, readJdCache, recordJdCacheHit, writeJdCache } from "@/lib/db/queries/jd-cache";
import { JD_MAX_CHARS } from "@/lib/domain/guardrails";
import { isFresh, isShareable, jdCacheKey } from "@/lib/domain/jd-cache";
import { stripBoilerplate } from "@/lib/domain/jd-segment";
import { ok, type Result } from "@/lib/domain/types";

export async function analyzeJd(args: {
  clerkUserId: string;
  analysisId: string;
  rawText: string;
  /** analyses.content_hash. Null bypasses the shared cache (evals measure the model). */
  contentHash: string | null;
}): Promise<Result<{ analysis: JdAnalysis; truncated: boolean; aiRunId: string | null; cached: boolean }>> {
  // PR-5: boilerplate stripped before the ceiling is applied, so a posting
  // with a long benefits section gets more of its ACTUAL content inside the
  // window rather than losing it to truncation.
  const stripped = stripBoilerplate(args.rawText);
  const truncated = stripped.text.length > JD_MAX_CHARS;
  const text = truncated ? stripped.text.slice(0, JD_MAX_CHARS) : stripped.text;
  const now = new Date();

  // F2 shared cache: keyed by content_hash + prompt version + model.
  const key = jdCacheKey(args.contentHash, postingReader.promptVersion, MODELS[postingReader.model]);
  if (key) {
    const entry = await readJdCache(key);
    if (entry && isFresh(entry.createdAt, now)) {
      // N6: a cached result re-enters only through the schema.
      const parsed = JdAnalysisSchema.safeParse(entry.result);
      // content_hash lowercases and collapses whitespace, but stripBoilerplate splits on
      // blank lines, so re-check every quote against THIS member's text.
      const usable =
        parsed.success && isShareable(parsed.data.meta) && (await postingReader.verify?.(parsed.data, { text })) == null;
      if (parsed.success && usable) {
        // The Jev injection check (runAgent, injection_jev) is skipped on a hit on purpose: it only
        // flags (IN-5) and already ran on this identical text. The regex scan (createAnalysis) and
        // the protected filter (run-analysis stage ①) still run on every hit.
        await recordJdCacheHit(entry.id, now);
        console.info(`[jd-cache] hit requirements=${parsed.data.requirements.length}`);
        return ok({ analysis: parsed.data, truncated, aiRunId: null, cached: true });
      }
      console.warn("[jd-cache] unusable entry");
    }
  }

  const outcome = await runAgent(postingReader, { text }, {
    clerkUserId: args.clerkUserId,
    analysisId: args.analysisId,
  });

  if (!outcome.ok) return outcome;
  const analysis = outcome.value.value;
  if (key && isShareable(analysis.meta) && (await jdCacheOwnerExists(args.clerkUserId, args.analysisId))) {
    await writeJdCache(key, analysis, now);
  }
  return ok({ analysis, truncated, aiRunId: outcome.value.aiRunId, cached: false });
}
