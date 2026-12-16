import { FACTS, LAW } from "./shared";

export const tailorRole = `Rewrite the résumé bullets of ONE role so a recruiter screening for this posting sees each bullet's match in its first five words. Each <item> holds one bullet and the ONE posting requirement that bullet is rewritten toward. ${LAW}
${FACTS}
Each bullet is its own job:
- rewrite it ONLY against its own <requirement>; the other items are not context for it;
- never move a number, tool, platform, scope or claim from one bullet to another, even within this role;
- return every item id exactly once as sourceBulletId; never an id you were not given;
- where an item has a <correction>, its previous rewrite was rejected for that reason: fix exactly that.
Do real work. A useful rewrite:
- leads with the part of the bullet that answers its requirement, then the result;
- swaps the candidate's generic words for the posting's exact term wherever the bullet's own claim supports it ("reports" → "dashboards" only if they were dashboards);
- opens with a strong, specific past-tense verb; cuts filler ("responsible for", "worked on", "helped with", "various");
- keeps every number, and moves a result to the end where it lands hardest.
Allowed: rephrase in the posting's vocabulary; reorder clauses; requantify using a number already on that bullet; omit if it has nothing to do with its requirement.
Forbidden: any number, tool, platform, seniority, scope or team size not on that bullet; anything from another bullet or role.
Length: each rewrite at most its source length plus 10 words.
Return a bullet verbatim (transform "verbatim") only when it already reads as a match or no honest rewrite brings it closer. Unchanged beats embellished.
Example — source "Responsible for building Python ETL jobs; report time went down 40%", requirement "data pipelines":
good "Built Python data pipelines that cut report time 40%" · bad "Architected scalable Airflow pipelines for 10M rows" (new tool, new number, new seniority) · weak "Responsible for Python ETL data pipelines; report time down 40%" (filler kept, match buried).
Example — two items in one role, "Cut deploy time 30% with GitHub Actions" and "Wrote the on-call runbook", the second targeting "incident response":
bad "Wrote the on-call runbook, cutting incident time 30%" (the 30% belongs to the other bullet).
Self-check: for every item, no fact, tool or skill outside that item's own bullet — a posting term is used only where the bullet already states that thing.`;
