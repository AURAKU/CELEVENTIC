# Post-#135 integration release candidate (not production)

**Branch:** `integrate/post-135-rc`  
**HEAD:** `6ecaf3e18b5efbb384ae633377ffe412ecddae30`  
**Lineage:** `ac8fa568` (assignment fold) → packaging/guest-path fixes → CI lint/inventory → **this HEAD**  
**Base:** `37c831496d6f0e798da54e88cf79145e0bdea842` (live payment hotfix)  
**PR:** https://github.com/AURAKU/CELEVENTIC/pull/136  
**Production:** remains `37c83149` / `BFActTH_BiXXPYf5xkkYv`. This branch is **not** deployed.

Payment live-charge guard from PR #135 was **not** overwritten. `CELEVENTIC_PAYMENT_ENV=production` on live.

## Included from checkpoint (systematic, not dirty-tree deploy)

- Celeventic Creators + 15/85 commission + seller role index
- Ticket catalogue gallery, Discover schedule/tickets/header, locale dock, Seraphine hourglass ink
- Additive migrations `20261224120000_celeventic_creators`, `20261224180000_unified_seller_economy`
- Permanent CI packaging of `scripts/fixtures/` + guest invitation path no longer calls Edwin recovery on every render

## Isolated migration rehearsal (2026-12-25T00:23Z)

Copy only: `/tmp/rc-post135-migr-rehearsal-20261225T002342Z/rehearsal.db`

- Live `production.db` **61** migrations (unchanged)
- Rehearsal applied 2 migrations → **63**
- invitations **631** / events **11** / guests **648** unchanged on the copy
- Live counts unchanged after rehearsal

## Production artifact (prepared, not deployed)

Downloaded from successful integrity run to `/home/celeadmin/celeventic-release-artifacts/rc-post135-6ecaf3e1/`:

| Field | Value |
|---|---|
| Archive | `integration-da7e8761b59a-0xq4b9DUEI_6Mj8kb1f4e.tar.gz` |
| CI sourceCommit | `da7e8761b59a1cd8aed8972050ab65d25520b9e8` (PR merge ref for the `6ecaf3e1` head) |
| BUILD_ID | `0xq4b9DUEI_6Mj8kb1f4e` |
| Portability | `ok: true` |
| Packaged Edwin fixture SHA-256 | `23df1c19a614ea9096e6da6c0b6d120ebefcb35f8cf47ac8aa32bd7b139b713d` |

## GitHub CI

| Check | Result |
|---|---|
| `integrity` | **SUCCESS** run [51687453924](https://github.com/AURAKU/CELEVENTIC/actions/runs/51687453924) (~14 min) |
| Covers | typecheck, lint, assignment-12b, route inventory, test matrix, production `next build`, package + portability (required fixture SHA) |

## Honest production-approval gate

| Item | Status |
|---|---|
| Payment hotfix preserved on live | **VERIFIED** |
| Disk ≥60 GB available | **VERIFIED** (~60 GB / 80%) |
| Edwin fixture on live runtime SHA `23df1c19…` | **VERIFIED** (do not repeat repair) |
| Public customer invitations HTTP 200 | **VERIFIED** (curl) |
| RC GitHub integrity | **VERIFIED** |
| Creators / seller migrations on live | **NOT IMPLEMENTED** (rehearsed on copy only) |
| Browser EN/FR/zh + RSVP/QR/seating/gift E2E | **IMPLEMENTED — VERIFICATION PENDING** |
| GH₵20 live gift | **IMPLEMENTED — VERIFICATION PENDING** (founder must pay) |
| RC overlay deploy | **NOT IMPLEMENTED** (needs founder authorization) |
