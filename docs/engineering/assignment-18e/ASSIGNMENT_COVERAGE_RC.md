# Assignment coverage — `integrate/post-135-rc` `6ecaf3e1`

Base: live payment hotfix `37c83149`. Payment live-charge guard **not overwritten**.

Fold commit `ac8fa568` remains in history. HEAD includes packaging, guest-path, lint, and 12B inventory follow-ups required for GitHub `integrity`.

| Assignment / area | In this RC | Status |
|---|---|---|
| Paystack live-charge guard / PR 135 | Inherited from `37c83149` | **VERIFIED** LIVE on production |
| CI artifact `scripts/fixtures/` completeness | Yes (`ci-package-build-artifact.mjs` + `ci-artifact-required-files.mjs`) | **VERIFIED** in GitHub integrity / portability |
| Public invitation rendering without recovery fixture | Yes (`getInvitationByLink` + event-day) | **VERIFIED** unit tests; live still 37c83149 with restored file |
| Creators 15/85, licences, admin, earnings | Yes | Isolated tests; migrations **not** live |
| Unified seller roles | Yes | Isolated; migrations **not** live |
| Ticket catalogue gallery | Yes | Isolated |
| Discover schedule, tickets, header, no CITY | Yes | Isolated |
| Locale dock | Yes | Isolated |
| Seraphine hourglass ink | Yes | Isolated |
| Landing / CeleYou copy and approved mark | Yes | Isolated |
| RSVP / funeral / seating / EventOS pages | Yes (selected) | Isolated |
| CeleMarket / shop / templates | Yes (pages + marketplace) | Isolated |
| CelePalm activate honesty route | Yes | Isolated |
| CeleMe / CelePocket / CeleFind / Memory Vault / SEO / corporate | Present on **base `37c83149`** | Inherited |
| Admin Paystack credential APIs | Left on main (37c83149) | Inherited |
| Auth / password-reset CI (PR 133) | On `37c83149` | Inherited |
| GitHub `integrity` on this branch | PR #136 | **VERIFIED** SUCCESS `51687453924` |

Dirty checkpoint still holds extra overlapping runtime files (redis/middleware/admin-integrations) **intentionally not merged** so live payment code stays authoritative.
