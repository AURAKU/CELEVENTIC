# Assignment coverage — `integrate/post-135-rc` `ac8fa568`

Base: live payment hotfix `37c83149`. Payment live-charge guard **not overwritten**.

| Assignment / area | In this RC | Status |
|---|---|---|
| Paystack live-charge guard / PR 135 | Inherited from `37c83149` | LIVE on production |
| Creators 15/85, licences, admin, earnings | Yes | Isolated tests; migrations **not** live |
| Unified seller roles | Yes | Isolated |
| Ticket catalogue gallery | Yes | Isolated |
| Discover schedule, tickets, header, no CITY | Yes | Isolated |
| Locale dock | Yes | Isolated |
| Seraphine hourglass ink | Yes | Isolated |
| Landing / CeleYou copy and approved mark | Yes | Isolated |
| RSVP / funeral / seating / EventOS pages | Yes (selected) | Isolated |
| CeleMarket / shop / templates | Yes (pages + marketplace) | Isolated |
| CelePalm activate honesty route | Yes | Isolated |
| CeleMe / CelePocket / CeleFind / Memory Vault / SEO / corporate | Present on **base `37c83149`** (already on main/prod). Not re-copied from dirty a18e where that would fight the payment hotfix | Inherited |
| Admin Paystack credential APIs | Left on main (37c83149) | Inherited; not overwritten from dirty tree |
| Auth / password-reset CI (PR 133) | On `37c83149` | Inherited |

Dirty checkpoint still holds extra overlapping runtime files (redis/middleware/admin-integrations) **intentionally not merged** so live payment code stays authoritative until CI on this RC is green.
