# Assignment 18 — Final GitHub reconciliation, production deployment, and live platform parity

**Captured:** 2026-12-23T17:30Z (identities refreshed; earlier 11:32Z / 12:51Z body retained below)  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**Published integration (before this docs pin):** `7e208a99`  
**Porcelain:** dirty tree **not reset, not cleaned** (hub/icons unpublished)  
**Cutover preparation (frozen, historical):** [`RELEASE_B_CUTOVER_PREP.md`](./RELEASE_B_CUTOVER_PREP.md) — identity `e2518b70`; do **not** use for new cutover.  
**Current main Gate B prep (18C):** [`MAIN_POST_18C_GATE_B_PREP.md`](./MAIN_POST_18C_GATE_B_PREP.md) — `67a8f126` / `I4RJZk9sV-ZdujRtL9vhC`; production execution **not** authorized.  
**Frozen Release B (historical):** `e2518b70` / `2zVi4Pdq32YKYfmRt_cjr` / artifact SHA `f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8`

Assignment 18 closes the loop between GitHub publication, the Hetzner integration workspace, the published Release B candidate, and live www — without mutating production `:3001`, without redeploying Gate A, and without opening Gate B until founder authorization.

## Honest overall status

| Area | Status |
|---|---|
| Gate A (Release A) on www | **VERIFIED** deployed `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_`; administrator www login **ACCEPTED** after authorized recovery. Do not redeploy Gate A. |
| Gate B (Release B) | **CLOSED** — on-server scripts + preflight package for **main** `67a8f126`; production execution **not** authorized |
| Main candidate `67a8f126` | **VERIFIED** — PR #133 merged; main CI [`51444856954`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51444856954) success; artifact on Hetzner **VERIFIED** ([`MAIN_POST_18C_GATE_B_PREP.md`](./MAIN_POST_18C_GATE_B_PREP.md)) |
| Frozen candidate `e2518b70` | **VERIFIED** historical bundle; CI [`51361512295`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51361512295); superseded for cutover by `67a8f126` |
| Cutover / rollback scripts | **IMPLEMENTED — VERIFICATION PENDING** production execution; isolated rehearsal **VERIFIED** |
| Integration workspace vs candidate | Dirty porcelain **excluded** from this cutover (hub Redis/Resend/i18n, icons). Committed hub blobs match freeze. |
| M4-only commit `a018c2d1` | **NOT on GitHub** — preserve only; disposition deferred; **not on this host** |
| Workstream C (mobile / M1) | **PAUSED** per founder directive — no M4 SSH polling |
| Assignment 12B commercial acceptance | **NOT COMPLETE** |
| Addendum A centralized integrations | **PARTIAL** — add/edit/enable/disable/test/delete-custom **in** `e2518b70`; live credentials missing |
| Preview `:3000` as production | **Forbidden** — preview is `c1e88f98`, not www |

A green CI run or a commit on integration is **not** a production deployment.

## Controlled workflow (anti-drift)

```text
Development → GitHub → Integration → CI → Staging → Acceptance → Founder approval → Production → Live verification
```

| Stage | Current identity | On www? |
|---|---|---|
| Development / preview `:3000` | `c1e88f98dbd7` / `nJPaPoDUN1DI9keYa-RsZ` | No |
| GitHub `integration/post-hetzner-migration` | `7e208a99` at last HTTPS ls-remote | No |
| GitHub `release/a18-unified-candidate` | `ca76f522` (docs after freeze; deploy identity remains `e2518b70`) | No |
| GitHub `release/a-auth-hotfix` / Gate A | `c1c5b0f62091` / `UmflPCxFWV_iMjl7_kGb_` | **Yes** |
| Production `:3001` / www | Same as Gate A row; schema **42** migrations | **Yes** |
| Frozen Release B artifact | `e2518b70` / `2zVi4Pdq32YKYfmRt_cjr` — **not** on www | No |

## Deliverables (this assignment)

| Document | Purpose |
|---|---|
| [`SOURCE_RECONCILIATION.md`](./SOURCE_RECONCILIATION.md) | HTTPS ref fetch, ancestry, dirty census, M4 disposition, reconciled candidate recommendation |
| [`MAIN_POST_18C_GATE_B_PREP.md`](./MAIN_POST_18C_GATE_B_PREP.md) | **Current Gate B prep** — main `67a8f126` triad; on-server `GATE_B_PREP.md` + scripts |
| [`RELEASE_B_CUTOVER_PREP.md`](./RELEASE_B_CUTOVER_PREP.md) | **Historical** frozen `e2518b70` execution package — do not use for new cutover |
| [`RELEASE_B_AUTHORIZATION_SHEET.md`](./RELEASE_B_AUTHORIZATION_SHEET.md) | Short founder authorization sheet |
| [`RELEASE_B_PRODUCTION_APPROVAL_PACKAGE.md`](./RELEASE_B_PRODUCTION_APPROVAL_PACKAGE.md) | Earlier Gate B package — superseded for procedure by cutover prep |
| [`PLATFORM_PARITY_MATRIX.md`](./PLATFORM_PARITY_MATRIX.md) | www vs preview vs candidate route probes (refreshed 11:30Z) |
| [`ADDENDUM_A_INTEGRATION_INVENTORY.md`](./ADDENDUM_A_INTEGRATION_INVENTORY.md) | **Addendum A** — API/provider inventory and honest live credential status |
| [`ADDENDUM_A_CAPABILITY_MATRIX.md`](./ADDENDUM_A_CAPABILITY_MATRIX.md) | Provider capabilities, dependencies, restart rules |
| [`ADDENDUM_A_ADMIN_ACCEPTANCE.md`](./ADDENDUM_A_ADMIN_ACCEPTANCE.md) | 20-point admin acceptance matrix |
| [`ADDENDUM_A_CREDENTIAL_SECURITY.md`](./ADDENDUM_A_CREDENTIAL_SECURITY.md) | Secret storage, precedence, SSRF |
| [`ADDENDUM_A_VERIFICATION.md`](./ADDENDUM_A_VERIFICATION.md) | Tests, migration, recovery, remaining credential blockers |
| Assignment 17 dashboard | [`../assignment-17/RELEASE_DASHBOARD.md`](../assignment-17/RELEASE_DASHBOARD.md) — extended with A18 pointer |

## Reused evidence (do not repeat drills)

| Evidence | Location |
|---|---|
| Gate A machine checks PASS | A17 `GATE_A_APPROVAL_PACKAGE.md` — 11:13Z |
| Migrate lab 42→61 | `/tmp/a17-gate-b-20261223T1100Z/` (hourly `production-20261223-110000.db`) |
| Post-Gate-A candidate tests | `/tmp/a17-release-b-post-gate-a-20261223T1115Z/` |
| Media recovery | A17 `MEDIA_RECOVERY.md` — **ACCEPTED** |
| Parity matrix / screenshots | `/tmp/a17-parity-20261223T102128Z/` |
| Workstream C | `/home/celeadmin/workstream-c/WORKSTREAM_C_RECONCILIATION.md` |

## Hard rules (this pass)

- **Do not** redeploy Gate A or mutate live `production.db` (schema **42**).
- **Do not** point nginx/www at preview `:3000`.
- **Do not** force-pull, reset, or clean the **487**-entry integration porcelain.
- **Do not** publish or discard M4 `a018c2d1` without founder decision.
- SSH `git fetch` remains **unavailable** (`Permission denied`); use **HTTPS** `git ls-remote` or `gh` when needed.

## Gate status

| Gate | Status |
|---|---|
| Gate A | **Deployed** — do not touch; administrator P0 **closed** |
| Gate B | **CLOSED** — execute only from on-server `release-main-67a8f126/GATE_B_PREP.md` after written authorization of `67a8f126` checksums ([`MAIN_POST_18C_GATE_B_PREP.md`](./MAIN_POST_18C_GATE_B_PREP.md)) |
| Assignment 12B commercial | **NOT COMPLETE** |

## Related

- Assignment 17 index: [`../assignment-17/README.md`](../assignment-17/README.md)
- Reconciliation ledger: [`../assignment-17/RELEASE_B_RECONCILIATION_LEDGER.md`](../assignment-17/RELEASE_B_RECONCILIATION_LEDGER.md)
- Definitive prior Gate B body: [`../assignment-17/GATE_B_EXECUTION_PACKAGE.md`](../assignment-17/GATE_B_EXECUTION_PACKAGE.md)