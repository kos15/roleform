import "server-only";
import { roleTailorSchema } from "../schemas/tailored-bullets";
import { PROMPT_VERSIONS, SYSTEM } from "../system-prompts";
import type { DomainBullet, DomainRequirement } from "@/lib/domain/types";
import { defineAgent } from "./define";
import * as prompt from "../prompts/role-tailor";

export interface RoleTailorItem {
  bullet: DomainBullet;
  requirement: DomainRequirement;
  /** Repair call only: why this bullet's previous rewrite was rejected. A fixed sentence or guard finding, never checker prose. */
  correction?: string;
}
export interface RoleTailorInput {
  jobTitle: string;
  items: RoleTailorItem[];
}

/** Output ceiling for a role call: 400 a bullet, never under 2,000 (a one-bullet role needs the headroom). */
export const roleTailorCap = (bullets: number): number => Math.max(2_000, 1_000 + 400 * bullets);

/**
 * RoleTailor — one role's bullets (at most eight), each against its own target
 * requirement (F5). Never the posting and never another role: that scoping is
 * what stops one role's experience bleeding into another's bullet, and it
 * outranks prompt caching.
 *
 * There is no agent-level `checker`: `runStructured`'s checker judges the whole
 * output, so one flagged bullet would send the whole role verbatim. The
 * per-bullet guard and Jev check live in `tailorRole` (lib/ai/services/tailor.ts),
 * which repairs only the flagged bullets. `verify` here is structural only.
 *
 * `define.ts` already accepts a function for `schema` and `maxOutputTokens`,
 * so the schema (the role's own ids) and the ceiling (per bullet) come from the input.
 */
export const roleTailor = defineAgent({
  name: "tailor_role",
  promptVersion: PROMPT_VERSIONS.tailorRole,
  model: "writer",
  schema: (i: RoleTailorInput) => roleTailorSchema(i.items.map((x) => x.bullet.id) as [string, ...string[]]),
  system: SYSTEM.tailorRole,
  staticContext: prompt.staticContext,
  dynamicContext: prompt.dynamicContext,
  reasoningEffort: "low",
  maxOutputTokens: (i) => roleTailorCap(i.items.length),
  timeoutMs: 60_000,
  retries: 1,
  inputGuards: ["pii"],
  outputGuards: [], // links and tone are judged per bullet in tailorRole, not over the whole output
  verify: (value, i) => {
    const seen = new Map<string, number>();
    for (const row of value.bullets) seen.set(row.sourceBulletId, (seen.get(row.sourceBulletId) ?? 0) + 1);
    const missing = i.items.map((x) => x.bullet.id).filter((id) => !seen.has(id));
    const repeated = [...seen].filter(([, n]) => n > 1).map(([id]) => id);
    if (missing.length === 0 && repeated.length === 0) return null;
    return `Return every item id exactly once. Missing: ${missing.join(", ") || "none"}. Repeated: ${repeated.join(", ") || "none"}.`;
  },
});
