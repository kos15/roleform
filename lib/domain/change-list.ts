import { summariseChanges } from "./diff";
import { FABRICATION_KINDS } from "./fabrication";

/** The slice of a tailored bullet the change list reads. */
export interface ChangeListItem {
  originalText: string;
  rewrittenText: string;
  transform: string;
  /** Why a rewrite was not kept: a guard finding, "checker", or an operational code. */
  blockedBy: string[];
}

/**
 * Whether a `blockedBy` entry is a guard refusing the rewrite — "guard" (links,
 * tone), "checker" (Jev), or a fabrication finding `kind:token`. The rest
 * (`token_ceiling`, `model_failed`, `schema_invalid`, …) say the model never
 * produced a verdict, which is not a rejection of anything it wrote.
 */
export function isGuardBlock(token: string): boolean {
  return token === "guard" || token === "checker" || FABRICATION_KINDS.some((kind) => token.startsWith(`${kind}:`));
}

/** The "what changed" lines on a draft (the card and the context rail). */
export function buildChangeList(tailored: ChangeListItem[]): string[] {
  const changed = tailored.filter((t) => t.transform !== "verbatim" && t.transform !== "omit");
  const rejected = tailored.filter((t) => t.blockedBy.some(isGuardBlock));
  const out = [summariseChanges(tailored.map((t) => ({ original: t.originalText, rewritten: t.rewrittenText })))];
  if (changed.length > 0) {
    out.push(`Bullets reordered to lead with what the posting asks for most often.`);
  }
  if (rejected.length > 0) {
    // Surfaced deliberately: the guard firing is information, not an internal detail.
    out.push(`${rejected.length} rewrite(s) were rejected for adding detail you hadn't stated, and kept verbatim.`);
  }
  return out;
}
