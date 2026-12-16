# Cost, speed and prep quality — index (2026-12-15)

One owner request, six parts. Each large part has its own plan; the small ones
were done directly (CLAUDE.md §16: small changes skip the planner, never the
test, review or commit standard).

| Part | Plan | Decision |
|---|---|---|
| Batch bullet tailoring — one call per role, each bullet checked against its own id | [2026-12-15-role-tailoring.md](2026-12-15-role-tailoring.md) | hokage, 2026-12-15 |
| Prep and Learning generated on first open; scenario-based questions on a more capable model | [2026-12-15-lazy-prep-learning.md](2026-12-15-lazy-prep-learning.md) | hokage, 2026-12-15 |
| JD analysis shared across users, keyed by the posting's hash | [2026-12-15-shared-jd-cache.md](2026-12-15-shared-jd-cache.md) | hokage, 2026-12-15 |
| Résumé preview and results header render on the server | inline (PENDING.md) | — |
| Dark-mode change marks on the preview paper | inline (PENDING.md) | — |
| Mascot sheets resized; non-icon rasters stay WebP | inline (PENDING.md) | — |

## Declined

"ATS score compulsory in the range 90–98." The only number the product shows
is requirement coverage (CLAUDE.md §4, N4), and template ATS badges are
computed from structure (§5, N5). Neither can be set to a target range without
inventing it. What honestly moves coverage is rephrasing into the posting's
vocabulary where the profile supports it (the role-tailoring change), the
skill-confirmation rebuild, and the per-draft "Missing" list.
