import "server-only";
import { TailoredBulletSchema, type TailoredBulletOut } from "../schemas/tailored-bullets";
import { PROMPT_VERSIONS, SYSTEM } from "../system-prompts";
import { checkFabrication } from "@/lib/domain/fabrication";
import type { DomainBullet, DomainRequirement, Transform } from "@/lib/domain/types";
import { defineAgent } from "./define";
import * as prompt from "../prompts/bullet-tailor";
import { checkFabrication as checkWithJev } from "../typesafe/fabrication";
import { SKIPPED } from "../typesafe/verdict";

export interface BulletTailorInput {
  jobTitle: string;
  bullet: DomainBullet;
  requirement: DomainRequirement;
  profileTerms: string[];
}

/**
 * What the output means against the source. Verbatim and omit carry no text of
 * the model's, and a rewrite identical to the source is a verbatim one. Used by
 * `verify`, the checker and the service, so all three read the same text.
 */
export function settleRewrite(out: TailoredBulletOut, source: string): { text: string; transform: Transform } {
  if (out.transform === "omit") return { text: source, transform: "omit" };
  const text = out.rewrittenText.trim();
  if (out.transform === "verbatim" || text === source.trim()) return { text: source, transform: "verbatim" };
  return { text, transform: out.transform };
}

/**
 * BulletTailor — one bullet, one target requirement (F5). Never the whole
 * posting and never the whole profile: that scoping is what stops one role's
 * experience bleeding into another's bullet, and it outranks prompt caching
 * (these calls are below the ~1,024-token cache floor either way).
 *
 * Guard order on the way out: schema → no links, tone → the pure
 * fabrication guard → (Task 5) the Jev fabrication checker. Failing all of it
 * falls back to the member's own words in tailor.ts.
 */
export const bulletTailor = defineAgent({
  name: "tailor_bullet",
  promptVersion: PROMPT_VERSIONS.tailorBullets,
  model: "writer",
  schema: TailoredBulletSchema,
  system: SYSTEM.tailorBullets,
  staticContext: prompt.staticContext,
  dynamicContext: prompt.dynamicContext,
  reasoningEffort: "low",
  // 200 for the answer, the rest for reasoning; Task 8 measures.
  maxOutputTokens: 2_000,
  // A short answer that hasn't arrived in 30s isn't coming; fails open to the original.
  timeoutMs: 30_000,
  // specs §10: one retry, then fail open to the original.
  retries: 1,
  inputGuards: ["pii"],
  outputGuards: ["no_urls", "tone"],
  verify: (value, i) => {
    const settled = settleRewrite(value, i.bullet.text);
    if (settled.transform === "verbatim" || settled.transform === "omit") return null;
    if (settled.text.length < 10) {
      return 'rewrittenText is too short for a rewrite. Write the full bullet, or use transform "verbatim".';
    }
    // M4.3 — the deterministic guard, before a second round trip is spent.
    const findings = checkFabrication({
      source: i.bullet.text,
      rewritten: settled.text,
      profileTerms: i.profileTerms,
    });
    if (findings.length > 0) {
      return findings.map((f) => `Remove "${f.token}" — ${f.reason}. Only what the source bullet states.`).join(" ");
    }
    return null;
  },
  // The writer saw one requirement and every tool the profile states; the
  // checker sees the same. Still flagged after one rewrite → verbatim (tailor.ts).
  checker: {
    run: async (i, out, ctx) => {
      const { text } = settleRewrite(out, i.bullet.text);
      // Unchanged text: there is nothing to have invented.
      if (text === i.bullet.text) return SKIPPED;
      return checkWithJev(
        { source: i.bullet.text, profileTerms: i.profileTerms, postingTerms: [i.requirement.text] },
        { text },
        ctx,
      );
    },
    rejectMessage: "The rewrite overstated the source bullet; the member's own words are used instead.",
  },
});
