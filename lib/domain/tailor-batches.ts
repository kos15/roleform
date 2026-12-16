import type { DomainBullet, DomainRequirement } from "./types";

/** A role call holds at most this many bullets (specs §10). */
export const ROLE_BATCH_MAX = 8;

export interface TailorTarget {
  bullet: DomainBullet;
  requirement: DomainRequirement | null;
}

export interface TailorBatch {
  scopeRef: string;
  items: Array<{ index: number; bullet: DomainBullet; requirement: DomainRequirement }>;
}

/**
 * Group ranked bullets into one batch per role (`scopeRef`), chunked at `max`.
 *
 * Roles never mix in a batch (§3): a call carries one role's bullets, so one
 * role's experience cannot bleed into another's. A bullet with no requirement
 * never enters a batch — it is returned in `untargeted` and keeps the member's
 * own words. `index` is the position in `targets`, which is the ranked order.
 *
 * Batches are sorted by their first ranked bullet, so the most relevant chunks
 * run first and the token ceiling cuts the least relevant ones.
 */
export function planTailorBatches(
  targets: TailorTarget[],
  max: number = ROLE_BATCH_MAX,
): { batches: TailorBatch[]; untargeted: number[] } {
  const untargeted: number[] = [];
  const groups = new Map<string, TailorBatch["items"]>();
  targets.forEach(({ bullet, requirement }, index) => {
    if (!requirement) {
      untargeted.push(index);
      return;
    }
    const items = groups.get(bullet.scopeRef) ?? [];
    items.push({ index, bullet, requirement });
    groups.set(bullet.scopeRef, items);
  });
  const batches: TailorBatch[] = [];
  // A non-positive size would never advance the loop below.
  const size = Math.max(1, max);
  for (const [scopeRef, items] of groups) {
    for (let i = 0; i < items.length; i += size) batches.push({ scopeRef, items: items.slice(i, i + size) });
  }
  batches.sort((a, b) => a.items[0].index - b.items[0].index);
  return { batches, untargeted };
}
