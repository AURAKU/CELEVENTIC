# Release A acceptance matrix

Candidate: `/home/celeadmin/apps/celeventic-release-a-998b841` at `998b841` plus two hotfix files.  
No candidate BUILD exists. Browser checks against a candidate server were not possible.

| Requirement | Method actually run | Result |
|---|---|---|
| No localhost redirects | Unit: canonical nginx headers produce `https://www.celeventic.com` login URL. Live candidate HTTP not run. | Unit **VERIFIED**. Candidate HTTP **BLOCKED**. Live production still redirects to localhost. |
| Unsigned protected routes → canonical HTTPS login | Source: middleware redirects to `/auth/login` with `localRedirectBase`. Production currently uses `/api/auth/signin` because `authorized()` is false. Checkpoint NextAuth pages already name `/auth/login`. | Source **VERIFIED**. Candidate HTTP **BLOCKED**. |
| Callback URLs remain safe | Source sets relative `callbackUrl` to path+search. Checkpoint `safeNextPath` tests 5/5. | Unit/source **VERIFIED**. Candidate HTTP **BLOCKED**. |
| Signed-in customer access | Requires candidate server | **BLOCKED** |
| Invalid sessions fail closed | Source gates `!token \|\| token.invalid`. Checkpoint token-invalidation unit test passed. | Unit/source **VERIFIED**. Candidate HTTP **BLOCKED**. |
| Unauthorized access refused | Source still redirects non-admin roles from `/admin` to `/dashboard?error=admin_forbidden`. RBAC unit tests 4/4. | Unit/source **VERIFIED**. Candidate HTTP **BLOCKED**. |
| Invitation, ticketing, CeleYou journeys unaffected | Matcher unchanged. Invitation and business-card first-run paths preserved. Hotfix does not touch those route files. Live public invite/CeleYou probes unchanged. | Source/live-production **VERIFIED as unaffected by this candidate source**. Candidate journey browser **BLOCKED**. |
| Production rollback prepared | BUILD copy + documented restore steps. Live rollback not executed. | **VERIFIED** as procedure |

Statuses follow the consolidation vocabulary: unit/source work that ran is **VERIFIED**; candidate runtime acceptance is **BLOCKED** pending a safe compile.
