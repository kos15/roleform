import "server-only";
import { runAgent } from "../agents/define";
import { outputGuardProblem } from "../agents/guards";
import { roleTailor, type RoleTailorItem } from "../agents/role-tailor";
import { summaryTailor } from "../agents/summary-tailor";
import { checkFabrication } from "@/lib/domain/fabrication";
import { ROLE_BATCH_MAX } from "@/lib/domain/tailor-batches";
import { checkFabrication as checkWithJev } from "../typesafe/fabrication";
import { correctionFor } from "../typesafe/verdict";
import type { DomainBullet, DomainRequirement, Result, Transform } from "@/lib/domain/types";

/**
 * Tailoring (F5, M4.1–M4.3).
 *
 * Scoping decision: one call carries ONE role's bullets (at most eight), each
 * with its own single target requirement. Never the JD and never another role.
 * The full profile is never sent alongside the JD — that is what stops one
 * role's experience bleeding into another's bullet, and no prompt wording is a
 * substitute for it.
 *
 * Cost decision: each bullet is tailored ONCE against its best-matching
 * requirement, and all eleven drafts reuse that tailored set with different
 * ordering and omission. Eleven independent rewrites of the same bullet would
 * multiply spend by eleven and produce eleven subtly different versions of one fact —
 * which is exactly the drift the spine exists to prevent.
 *
 * Layers between the model and the database:
 *   1. the schema built from the role's own ids   (N6)
 *   2. structural verify: every id exactly once, one corrective retry
 *   3. per bullet: the pure fabrication guard, then the Jev checker, each
 *      against that bullet's own source and requirement
 *   4. one repair call for the flagged bullets only, then verbatim
 * The FK is the fifth, and it is the one that cannot be talked around (N1).
 */

export interface TailoredResult {
  sourceBulletId: string;
  originalText: string;
  rewrittenText: string;
  transform: Transform;
  targetsRequirementId: string | null;
  aiRunId: string | null;
  /** Populated when the guard rejected a rewrite and we fell back to verbatim. */
  blockedBy: string[];
}

/** The member's own words. Always defensible; a fabricated bullet is the one failure this product cannot survive. */
export function verbatimResult(
  bullet: DomainBullet,
  targetsRequirementId: string | null,
  aiRunId: string | null,
  blockedBy: string[],
): TailoredResult {
  return {
    sourceBulletId: bullet.id,
    originalText: bullet.text,
    rewrittenText: bullet.text,
    transform: "verbatim",
    targetsRequirementId,
    aiRunId,
    blockedBy,
  };
}

type Judgement = { ok: true } | { ok: false; blockedBy: string[]; correction: string };
type Row = { sourceBulletId: string; rewrittenText: string; transform: Transform };

/** Jev checks in flight at once within one role call; a burst of 429s fails open (N6 second lock). */
const JEV_CONCURRENCY = 4;

/** `fn` over `xs` with at most `limit` in flight, results in input order. */
async function mapLimited<T, R>(xs: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(xs.length);
  let next = 0;
  const worker = async () => {
    while (next < xs.length) {
      const i = next++;
      out[i] = await fn(xs[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, xs.length) }, worker));
  return out;
}

export async function tailorRole(args: {
  clerkUserId: string;
  analysisId: string;
  jobTitle: string;
  items: Array<{ bullet: DomainBullet; requirement: DomainRequirement }>;
  /** The role's scoped allowlist: global skills + this scopeRef's skills (run-analysis `scopedTerms`). */
  profileTerms: string[];
}): Promise<{
  results: TailoredResult[];
  tokensUsed: number;
  /** False when a call failed and the provider's usage never reached us: the caller should charge its reservation. */
  tokensKnown: boolean;
}> {
  const { items, profileTerms } = args;
  if (items.length === 0) return { results: [], tokensUsed: 0, tokensKnown: true };
  if (new Set(items.map((i) => i.bullet.scopeRef)).size > 1) throw new Error("tailorRole: items must come from one role");
  if (items.length > ROLE_BATCH_MAX) throw new Error("tailorRole: at most 8 bullets per call");

  const ctx = { clerkUserId: args.clerkUserId, analysisId: args.analysisId };
  const plain = (xs: RoleTailorItem[]) => xs.map(({ bullet, requirement }) => ({ bullet, requirement }));

  const first = await runAgent(roleTailor, { jobTitle: args.jobTitle, items: plain(items) }, ctx);
  // Fail open to the originals.
  if (!first.ok) {
    return {
      results: items.map(({ bullet, requirement }) => verbatimResult(bullet, requirement.id, null, [first.error.code])),
      tokensUsed: 0,
      tokensKnown: false,
    };
  }
  let tokensUsed = first.value.inputTokens + first.value.outputTokens;

  const judge = async (item: (typeof items)[number], row: Row): Promise<Judgement> => {
    const { bullet, requirement } = item;
    if (row.rewrittenText.trim() === bullet.text.trim()) return { ok: true };
    const problem = outputGuardProblem({ rewrittenText: row.rewrittenText }, ["no_urls", "tone"]);
    if (problem) return { ok: false, blockedBy: ["guard"], correction: problem };
    const findings = checkFabrication({ source: bullet.text, rewritten: row.rewrittenText, profileTerms });
    if (findings.length > 0) {
      return {
        ok: false,
        blockedBy: findings.map((f) => `${f.kind}:${f.token}`),
        correction: findings.map((f) => `Remove "${f.token}" — ${f.reason}. Only what the source bullet states.`).join(" "),
      };
    }
    const verdict = await checkWithJev(
      { source: bullet.text, profileTerms, postingTerms: [requirement.text] },
      { text: row.rewrittenText },
      ctx,
    );
    if (verdict.flagged && !verdict.skipped) return { ok: false, blockedBy: ["checker"], correction: correctionFor(verdict) };
    return { ok: true };
  };

  const rowsOf = (value: { bullets: Row[] }) => new Map(value.bullets.map((r) => [r.sourceBulletId, r]));
  const clean = (item: (typeof items)[number], row: Row, aiRunId: string): TailoredResult => ({
    sourceBulletId: item.bullet.id,
    originalText: item.bullet.text,
    rewrittenText: row.rewrittenText,
    transform: row.transform,
    targetsRequirementId: item.requirement.id,
    aiRunId,
    blockedBy: [],
  });

  const firstRows = rowsOf(first.value.value as { bullets: Row[] });
  const firstRunId = first.value.aiRunId;
  const judged = await mapLimited(items, JEV_CONCURRENCY, async (item) => ({
    item,
    row: firstRows.get(item.bullet.id)!,
    verdict: await judge(item, firstRows.get(item.bullet.id)!),
  }));

  const byId = new Map<string, TailoredResult>();
  const failing: Array<{ item: (typeof items)[number]; blockedBy: string[]; correction: string }> = [];
  for (const { item, row, verdict } of judged) {
    if (verdict.ok) byId.set(item.bullet.id, clean(item, row, firstRunId));
    else failing.push({ item, blockedBy: verdict.blockedBy, correction: verdict.correction });
  }

  let tokensKnown = true;
  if (failing.length > 0) {
    const repair = await runAgent(
      roleTailor,
      { jobTitle: args.jobTitle, items: failing.map((f) => ({ ...f.item, correction: f.correction })) },
      ctx,
    );
    if (!repair.ok) {
      tokensKnown = false;
      for (const f of failing) byId.set(f.item.bullet.id, verbatimResult(f.item.bullet, f.item.requirement.id, firstRunId, f.blockedBy));
    } else {
      tokensUsed += repair.value.inputTokens + repair.value.outputTokens;
      const repairRunId = repair.value.aiRunId;
      const repairRows = rowsOf(repair.value.value as { bullets: Row[] });
      await mapLimited(
        failing,
        JEV_CONCURRENCY,
        async (f) => {
          const row = repairRows.get(f.item.bullet.id)!;
          const verdict = await judge(f.item, row);
          byId.set(
            f.item.bullet.id,
            verdict.ok
              ? clean(f.item, row, repairRunId)
              : verbatimResult(f.item.bullet, f.item.requirement.id, repairRunId, verdict.blockedBy),
          );
        },
      );
    }
  }

  return { results: items.map((i) => byId.get(i.bullet.id)!), tokensUsed, tokensKnown };
}

/** The one-line `tailorSummary` and the résumé summary paragraph (F5). */
export async function tailorSummary(args: {
  clerkUserId: string;
  analysisId: string;
  jobTitle: string;
  tailored: TailoredResult[];
  profileTerms: string[];
}): Promise<Result<{ summary: string; professionalSummary: string; aiRunId: string }>> {
  const outcome = await runAgent(
    summaryTailor,
    {
      jobTitle: args.jobTitle,
      bullets: args.tailored.filter((t) => t.transform !== "omit").map((t) => t.rewrittenText),
      profileTerms: args.profileTerms,
    },
    { clerkUserId: args.clerkUserId, analysisId: args.analysisId },
  );

  if (!outcome.ok) {
    return {
      ok: true,
      value: {
        summary: "Bullets reordered to lead with what this posting asks for.",
        professionalSummary: "",
        aiRunId: "",
      },
    };
  }

  return {
    ok: true,
    value: { ...outcome.value.value, aiRunId: outcome.value.aiRunId },
  };
}
