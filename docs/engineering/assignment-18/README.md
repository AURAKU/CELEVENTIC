# Assignment 18 — Final GitHub reconciliation, production deployment, and live platform parity

**Captured:** 2026-12-23T11:32Z  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**Local HEAD:** `cca0dd8394b797145cef0cf9d83fb4f3fb8ee1ec` (1 commit ahead of published `origin/integration/post-hetzner-migration`)  
**Porcelain:** **504** after Addendum A files (was **487**; tree **not reset, not cleaned**)

Assignment 18 closes the loop between GitHub publication, the Hetzner integration workspace, the published Release B candidate, and live www — without mutating production `:3001`, without redeploying Gate A, and without opening Gate B until founder authorization.

## Honest overall status

| Area | Status |
|---|---|
| Gate A (Release A) on www | **VERIFIED** deployed `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_`; machine checks **PASS** (reuse A17 11:13Z); signed-in login **NOT VERIFIED** |
| Gate B (Release B) | **CLOSED** — technical **NO-GO**; no live migrate, no `:3001` deploy |
| GitHub candidate `a191961f` | **VERIFIED** CI success [`51291344289`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51291344289); artifact SHA **VERIFIED** on host |
| Integration workspace vs candidate | **302 / 326** tracked modifications match candidate worktree; **24** classified exclusions (see reconciliation) |
| M4-only commit `a018c2d1` | **NOT on GitHub** — preserve only; disposition deferred |
| Workstream C (mobile / M1) | **PAUSED** per founder directive — no M4 SSH polling |
| Assignment 12B commercial acceptance | **NOT COMPLETE** |
| Addendum A centralized integrations | **PARTIAL** — hub exists; live credentials missing; published RC `a191961f` does not include this repair set |
| Preview `:3000` as production | **Forbidden** — preview is `c1e88f98`, not www |

A green CI run or a commit on integration is **not** a production deployment.

## Controlled workflow (anti-drift)

```text
Development → GitHub → Integration → CI → Staging → Acceptance → Founder approval → Production → Live verification
```

| Stage | Current identity | On www? |
|---|---|---|
| Development / preview `:3000` | `c1e88f98dbd7` / `nJPaPoDUN1DI9keYa-RsZ` | No |
| GitHub `integration/post-hetzner-migration` | `11acf31ad06b` (+ local doc commit `cca0dd83` unpushed) | No |
| GitHub `release/a17-unified-candidate` | `a191961ff336b866b53213e96382913cc230d561` | No |
| GitHub `release/a-auth-hotfix` / Gate A | `c1c5b0f62091` / `UmflPCxFWV_iMjl7_kGb_` | **Yes** |
| Production `:3001` / www | Same as Gate A row; schema **42** migrations | **Yes** |
| Release B isolated lab evidence | `a191961f` / `YYEdFxSit4ujyiLVVq87-` on migrated **copy** only | No |

## Deliverables (this assignment)

| Document | Purpose |
|---|---|
| [`SOURCE_RECONCILIATION.md`](./SOURCE_RECONCILIATION.md) | HTTPS ref fetch, ancestry, dirty census, M4 disposition, reconciled candidate recommendation |
| [`RELEASE_B_PRODUCTION_APPROVAL_PACKAGE.md`](./RELEASE_B_PRODUCTION_APPROVAL_PACKAGE.md) | **Primary Gate B package** — identity triad, migrate plan, backup, rollback, worker/uploads, smoke checklist, founder authorization block |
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
| Gate A | **Deployed** — do not touch |
| Gate B | **CLOSED** — see [`RELEASE_B_PRODUCTION_APPROVAL_PACKAGE.md`](./RELEASE_B_PRODUCTION_APPROVAL_PACKAGE.md) for GO criteria |
| Assignment 12B commercial | **NOT COMPLETE** |

## Related

- Assignment 17 index: [`../assignment-17/README.md`](../assignment-17/README.md)
- Reconciliation ledger: [`../assignment-17/RELEASE_B_RECONCILIATION_LEDGER.md`](../assignment-17/RELEASE_B_RECONCILIATION_LEDGER.md)
- Definitive prior Gate B body: [`../assignment-17/GATE_B_EXECUTION_PACKAGE.md`](../assignment-17/GATE_B_EXECUTION_PACKAGE.md)