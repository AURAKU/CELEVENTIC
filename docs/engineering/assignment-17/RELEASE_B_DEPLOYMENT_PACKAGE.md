# Assignment 17 — Release B deployment package

**Captured:** 2026-12-23T11:02Z  
**This document does not authorize production deployment, live migration, or Gate B.**  
**Definitive Gate B package:** [`GATE_B_EXECUTION_PACKAGE.md`](./GATE_B_EXECUTION_PACKAGE.md)

## Decision

**Technical NO-GO** for Release B production deployment.

Gate B remains **closed**. Commercial 12B acceptance remains **NOT COMPLETE**. The configuration engine remains **NOT IMPLEMENTED**. Production signed-in authentication remains **NOT VERIFIED**. The live domain still serves `998b841` / `GeUDPVA1srqOZmr7GsAjB`.

Release A is a separate auth-origin hotfix. It is **not** the complete platform update.

## Candidate identity

| Item | Value | Status |
|---|---|---|
| Branch | `release/a17-unified-candidate` | **VERIFIED** ls-remote |
| Commit | `a191961ff336b866b53213e96382913cc230d561` | **VERIFIED** |
| BUILD_ID | `YYEdFxSit4ujyiLVVq87-` | **VERIFIED** isolated health |
| CI | [`51291344289`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51291344289) **success** `2026-12-23T08:53:13Z` | **VERIFIED** `gh run view` 11:02Z |
| Artifact SHA-256 | `a22f466b2a434256bbda2b4d83f6099f653d7e9ae142fd8f9b51eb596d104c30` | **VERIFIED** recomputed |
| Artifact path | `/tmp/a17-rc-artifact-a191961f/integration-a191961ff336-YYEdFxSit4ujyiLVVq87-.tar.gz` | **VERIFIED** |
| Schema SHA-256 | `a11424985bbf447c63828144eb9b4d16f1b845cfd59b758eadd0aa56f8d419b1` | **VERIFIED** ≠ production `1b724310…` |
| Production schema | 42 migrations | **VERIFIED** live read-only |
| Candidate schema | 61 migrations after copy rehearsal | **VERIFIED** on copy only |

CI success is not production deployment.

## Reconciliation

See [`RELEASE_B_RECONCILIATION_LEDGER.md`](./RELEASE_B_RECONCILIATION_LEDGER.md). Recapture 10:21Z:

| Census | Count |
|---|---|
| Live modified tracked files vs live HEAD | 319 |
| Identical to candidate | 302 |
| Remaining tracked diffs | 17 |
| Candidate vs preview/live page routes | 235 = 235 |

Remaining 17 diffs stay classified as in the ledger: founder-review icon, deferred ecosystem docs, Assignment 15 / Gate A docs, live regressions (`offline-gate-pack.tsx`, `zone-manager.tsx`, `guest-wish.service.ts`), generated `tsconfig.json`, candidate-regenerated `route-inventory.json`. Incomplete live i18n copies stay excluded. Approved functionality present on preview/candidate pages is **not** on production.

## Visual and functional parity

See [`VISUAL_FUNCTIONAL_PARITY.md`](./VISUAL_FUNCTIONAL_PARITY.md) and [`VERSION_PARITY.md`](./VERSION_PARITY.md).

## Migration rehearsal — fresh production copy

**Latest (11:00Z):** Lab `/tmp/a17-gate-b-20261223T1100Z/`  
Source backup: `production-20261223-110000.db` (SHA-256 `508e38b6…`, sidecar match)  
Live `production.db` was not opened for write and remained **42** migrations.

Details and founder blockers: [`GATE_B_EXECUTION_PACKAGE.md`](./GATE_B_EXECUTION_PACKAGE.md).

**Prior:** Lab `/tmp/a17-parity-20261223T102128Z/`  
Source backup: `production-20261223-100003.db`  

| Check | Pre copy | After candidate migrate | Status |
|---|---|---|---|
| Migrations | 42 | 61 | **VERIFIED** copy only |
| Users / user-id SHA-256 | 22 / `838aa027f588072f991ebc28bb88e8627cfbd83ffa69a82fff51c71e8f40247b` (newline-joined ids) | same | **VERIFIED** |
| Events / guests / invitations | 11 / 648 / 631 | unchanged | **VERIFIED** |
| Payments / wallets | 36 / 10 | unchanged | **VERIFIED** |
| Wallet sum / payment sum | 2700 / 8727 | unchanged | **VERIFIED** |
| Integrity / FK | ok / 0 | ok / 0 | **VERIFIED** |
| Tables | 265 | 326 | **VERIFIED** |
| `memory_books` | absent | 0 rows | **VERIFIED** empty new table |
| Original copy after migrate | — | still 42 / 22 | **VERIFIED** |

Earlier rehearsal `/tmp/a17-release-b-rehearsal-20261223T0858Z` remains preserved: `rehearsal.db` 61 migrations; `rollback.db` 42; identity hash unchanged.

This proves copy-level record continuity. It does **not** prove production signed-in login, published-link survival after a live migrate, or application rollback after a live migrate.

## Existing-account authentication

Release A Gate A package: [`GATE_A_APPROVAL_PACKAGE.md`](./GATE_A_APPROVAL_PACKAGE.md). Systemd preserve defect is corrected. Production login still **NOT VERIFIED**. Isolated candidate lab accounts previously signed in on a lab DB, not on production credentials.

Do not reset passwords. Do not reseed users. Do not copy `integration-test.db` onto production.

## Database and media continuity

| Item | Status |
|---|---|
| Live production DB 42 migrations / 22 users | **VERIFIED** |
| Hourly backup `production-20261223-110000.db` used for fresh copy (11:02Z) | **VERIFIED** sidecar OK |
| Production uploads 396 files; mapping unchanged this pass | **VERIFIED** earlier Gate A recapture; not remounted |
| Public invitation / CeleYou / NFC / guest QR on current production | **VERIFIED** `public-link-regression.sh`; auth-origin rows still FAIL |
| Media recovery snapshot `20261223-021501` | **ACCEPTED** founder evidence; not repeated |
| Candidate media against live uploads | **NOT VERIFIED** until authorized deploy |

## Production deployment commands

**None are authorized.**

If a later founder authorization opens Gate B, a Release B deploy would still require all of the following, none of which are approved now:

1. Gate A auth-origin repair completed and founder-verified, **or** Release B itself proven to fix www auth origin.
2. Fresh hourly backup younger than 3 hours, sidecar match, integrity ok.
3. Isolated migrate rehearsal repeated on that fresh copy.
4. Immutable artifact checksum match.
5. Explicit Release B migrate plan: production is 42 migrations; candidate needs 61. This is **not** a Gate A no-migrate swap.
6. Uploads/`var`/`.cache` mapped from current production, never from preview `integration-test.db`.
7. Preview `:3000` left on `c1e88f98` unless separately authorized.
8. Post-deploy founder login, public-link regression, and data-count checks.

Do not run `prisma migrate deploy` against `production.db` from this package.

## Rollback commands and limitations

Release B rollback is **not** the Gate A drop-in rollback.

| Layer | Limitation |
|---|---|
| Application | Can restore previous production BUILD `GeUDPVA1srqOZmr7GsAjB` only if the live schema is still compatible. After 42→61 migrate, old production code may not run against the new schema. Isolated rollback runtime previously required an unrestored 42-migration copy. |
| Database | Rolling back schema is a reviewed recovery, not an automatic script. Do not restore an older hourly backup over live customer writes without a founder-approved recovery plan. |
| Gate A rollback | `gate-a-rollback.sh` restores the current production unit. It does not apply to a migrated Release B schema. |

Isolated evidence: rollback copy remained 42 migrations / 22 users / wallet sum 2700.

## Expected downtime

Not authorized. A future Release B cutover would include process stop, schema migrate, and runtime switch. That is longer than Gate A’s no-migrate swap. Exact downtime cannot be claimed until a reviewed migrate window exists.

## Post-deployment acceptance checklist

Execute only after explicit Gate B authorization and a successful deploy:

1. www `/api/health` reports the authorized Release B commit and BUILD_ID.
2. www `/dashboard` and `/admin` redirect to `https://www.celeventic.com/auth/login`.
3. Existing customer login, refresh, logout, login.
4. Existing administrator login and `/admin`.
5. Password recovery pages remain available; no password resets as a test.
6. Public invitation, CeleYou, NFC, guest QR, `/uploads/` continuity.
7. `/tickets/catalogue`, `/shop`, CelePocket and other accepted new routes.
8. User/wallet/payment/invitation counts and wallet/payment sums match pre-migrate invariants unless a documented legitimate write occurred.
9. Preview `:3000` unchanged unless separately authorized.
10. Calling remains 501; palm matching remains fail-closed; live money remains gated unless separately approved.
11. Founder verifies the live experience.

Until those succeed, commercial acceptance stays incomplete.

## Remaining blockers

1. Gate A P0: production auth origin and signed-in login.
2. Assignment 12B commercial acceptance **NOT COMPLETE**.
3. Configuration engine **NOT IMPLEMENTED**.
4. Production schema 42 vs candidate 61; live migrate unauthorized.
5. Authenticated production-copy login **NOT VERIFIED**.
6. Full device / WeddingOS / FuneralOS / CorporateOS matrix **PARTIAL**.
7. Preview vs candidate homepage copy is not identical.
8. `/qr/scan` behavior differs between production and candidate.
9. Founder has not authorized Gate B.

**NO-GO.**
