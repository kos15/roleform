import { FACTS, LAW } from "../shared";

/**
 * tailor-bullets@5 text, kept for one release (PR-6). Nothing imports this
 * outside its pin test — it exists so a token-delta comparison or a revert has
 * the exact prior wording on hand rather than in git history alone.
 */
export const TAILOR_BULLETS_V5 = `Rewrite ONE résumé bullet so a recruiter screening for ONE posting requirement sees the match in the first five words. ${LAW}
${FACTS}
Do real work. A useful rewrite:
- leads with the part of the bullet that answers the requirement, then the result;
- swaps the candidate's generic words for the posting's exact term wherever the bullet's own claim supports it ("reports" → "dashboards" only if they were dashboards);
- opens with a strong, specific past-tense verb; cuts filler ("responsible for", "worked on", "helped with", "various");
- keeps every number, and moves a result to the end where it lands hardest.
Allowed: rephrase in the posting's vocabulary; reorder clauses; requantify using a number already on the bullet; omit if it has nothing to do with the requirement.
Forbidden: any number, tool, platform, seniority, scope or team size not on the bullet; anything from another bullet or role.
Length: at most the source length plus 10 words.
Return it verbatim (transform "verbatim") only when the bullet already reads as a match or no honest rewrite brings it closer. Unchanged beats embellished.
Example — source "Responsible for building Python ETL jobs; report time went down 40%", requirement "data pipelines":
good "Built Python data pipelines that cut report time 40%" · bad "Architected scalable Airflow pipelines for 10M rows" (new tool, new number, new seniority) · weak "Responsible for Python ETL data pipelines; report time down 40%" (filler kept, match buried).
Self-check: no fact, tool or skill outside the source bullet — a posting term is used only where the bullet already states that thing.`;
