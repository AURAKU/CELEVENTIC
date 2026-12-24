# Post-#135 integration release candidate (not production)

**Branch:** `integrate/post-135-rc`  
**Base:** `37c831496d6f0e798da54e88cf79145e0bdea842` (live payment hotfix)  
**Production:** remains `37c83149` / `BFActTH_BiXXPYf5xkkYv`. This branch is **not** deployed.

## Included from checkpoint (systematic, not dirty-tree deploy)

- Celeventic Creators + 15/85 commission + seller role index
- Ticket catalogue gallery, Discover schedule/tickets/header, locale dock, Seraphine hourglass ink
- Additive migrations `20261224120000_celeventic_creators`, `20261224180000_unified_seller_economy`

Payment live-charge guard from PR #135 was **not** overwritten.

## Isolated migration rehearsal

Copy of snapshot `/tmp/pr135-creators-rehearsal/rehearsal.db` only:

- Applied 2 migrations → 63 total on copy
- users 22 / events 11 / guests 648 / invitations 631 / payments 36 / wallets 10 unchanged
- Live `production.db` still **61** migrations

## Tests (RC tree)

91 pass / 0 fail: live-charge guard, creators lifecycle, sellers 15/85, catalogue gallery, discover schedule/tickets, locale dock, hourglass.

## Not ready for production

- Full TypeScript / lint / Next production build / E2E not run here (host swap / disk)
- Creators migrations **not** applied live
- Remaining assignment files still only in dirty checkpoint (CelePalm hardware honesty, etc.)
- Push + CI on this branch still required before any founder deploy of the RC
