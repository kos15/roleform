import "server-only";
import { roleTailorCap } from "@/lib/ai/agents/role-tailor";
import { tailorRole, verbatimResult, type TailoredResult } from "@/lib/ai/services/tailor";
import { TokenAccumulator } from "@/lib/domain/guardrails";
import { planTailorBatches, type TailorTarget } from "@/lib/domain/tailor-batches";
import { ANALYSIS_TOKEN_CEILING } from "@/lib/domain/tokens";

/**
 * Role batches in flight at once. Small on purpose: enough to take the
 * stage from minutes to well under one, few enough that a single run never
 * crowds the provider's rate limit or the database pool.
 */
export const TAILOR_CONCURRENCY = 5;

/**
 * Stage ③'s worker pool: one model call per role batch (lib/domain/tailor-batches.ts),
 * a few at a time, results written back at each bullet's ranked index so the
 * order the drafts are built in is the order the bullets were ranked.
 *
 * GR-5, the per-run ceiling: a call is admitted only if what is already spent,
 * plus what the calls in flight may still spend, plus this call's own output
 * cap fits under the ceiling. A call that does not fit waits for one in flight
 * to settle (its reservation is released and its real usage added); with none
 * in flight it can never fit, so its bullets go out exactly as written. A call
 * whose usage never reached us (a failure) is charged its reservation. Spend
 * can therefore pass the ceiling only by what a call's input and repair round
 * add beyond its output cap.
 */
export async function runTailorStage(args: {
  clerkUserId: string;
  analysisId: string;
  jobTitle: string;
  /** In ranked order. */
  targets: TailorTarget[];
  /** The skills a role's own bullets evidence, plus the global ones (G6). */
  scopedTerms: (scopeRef: string) => string[];
  ceiling?: number;
  concurrency?: number;
  /** Bullets finished so far, of the total — for the stage's progress bar. */
  onProgress?: (done: number, total: number) => void;
}): Promise<{ tailored: TailoredResult[]; ceilingHit: boolean }> {
  const { targets, ceiling = ANALYSIS_TOKEN_CEILING, concurrency = TAILOR_CONCURRENCY } = args;
  const budget = new TokenAccumulator(ceiling);
  let reserved = 0;
  let inFlight = 0;
  let ceilingHit = false;
  // FIFO admission: batches queue in ranked order and only the head may be
  // admitted, so room a settling call frees goes to the higher-ranked batch that
  // was waiting for it, not to the next batch its worker happens to pick up.
  const queue: Array<{ wake: () => void }> = [];
  const wakeHead = () => queue[0]?.wake();
  const wakeAll = () => queue.forEach((e) => e.wake());

  const { batches, untargeted } = planTailorBatches(targets);
  const slots: (TailoredResult | null)[] = new Array(targets.length).fill(null);
  for (const i of untargeted) slots[i] = verbatimResult(targets[i].bullet, null, null, []);
  let nextBatch = 0;
  let finished = untargeted.length;
  let aborted = false;

  const worker = async () => {
    while (!aborted && nextBatch < batches.length) {
      const batch = batches[nextBatch++];
      const reservation = roleTailorCap(batch.items.length);

      let admitted = false;
      const me = { wake: () => {} };
      queue.push(me);
      while (!aborted) {
        if (queue[0] === me) {
          if (budget.total + reserved + reservation <= ceiling) {
            admitted = true;
            break;
          }
          if (inFlight === 0) break;
        }
        await new Promise<void>((resolve) => {
          me.wake = resolve;
        });
      }
      queue.splice(queue.indexOf(me), 1);
      if (aborted) return;
      if (admitted) {
        // Claim the room before anything else runs, then let the next in line look.
        reserved += reservation;
        inFlight++;
      }
      wakeHead();

      if (!admitted) {
        ceilingHit = true;
        for (const item of batch.items) slots[item.index] = verbatimResult(item.bullet, null, null, ["token_ceiling"]);
      } else {
        let spent = reservation;
        try {
          const out = await tailorRole({
            clerkUserId: args.clerkUserId,
            analysisId: args.analysisId,
            jobTitle: args.jobTitle,
            items: batch.items.map(({ bullet, requirement }) => ({ bullet, requirement })),
            profileTerms: args.scopedTerms(batch.scopeRef),
          });
          // A call whose usage is not fully known is charged its reservation on top of
          // what it did report (a failed repair's spend is otherwise dropped).
          spent = out.tokensKnown ? out.tokensUsed : out.tokensUsed + reservation;
          const at = new Map(batch.items.map((item) => [item.bullet.id, item.index]));
          for (const result of out.results) slots[at.get(result.sourceBulletId)!] = result;
        } catch (e) {
          // The stage stops and degrades; the other workers take nothing further.
          aborted = true;
          throw e;
        } finally {
          reserved -= reservation;
          inFlight--;
          budget.add(spent);
          wakeHead();
        }
      }

      // This is the run's slowest stretch, and a progress bar that sat still
      // for all of it read as broken, not slow.
      finished += batch.items.length;
      if (!aborted) args.onProgress?.(finished, targets.length);
    }
  };

  try {
    await Promise.all(Array.from({ length: Math.min(concurrency, batches.length) }, () => worker()));
  } finally {
    aborted = true;
    wakeAll();
  }
  return { tailored: slots.filter((s): s is TailoredResult => s !== null), ceilingHit };
}
