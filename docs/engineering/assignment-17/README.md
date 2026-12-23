# Assignment 17 — corrective engineering continuation

**Captured:** 2026-12-23T11:02Z  
**Production cutover:** not executed. Gate A execution remains closed pending founder TTY cutover. Gate B remains closed. Release B production deploy is **NO-GO**.

The live domain still serves production `998b841` / `GeUDPVA1srqOZmr7GsAjB`. Preview `:3000` serves `c1e88f98` / `nJPaPoDUN1DI9keYa-RsZ`. Those are different applications. GitHub `main` and CI success are not production deployment.

| Document | Purpose |
|---|---|
| [`RELEASE_DASHBOARD.md`](./RELEASE_DASHBOARD.md) | Actual deployed version of every environment |
| [`VERSION_PARITY.md`](./VERSION_PARITY.md) | Commit, BUILD_ID, directory, database, and domain identity |
| [`VISUAL_FUNCTIONAL_PARITY.md`](./VISUAL_FUNCTIONAL_PARITY.md) | Route-by-route preview / production / candidate comparison |
| [`GATE_A_APPROVAL_PACKAGE.md`](./GATE_A_APPROVAL_PACKAGE.md) | P0 auth-origin repair; Release A is **not** the complete platform |
| [`GATE_B_EXECUTION_PACKAGE.md`](./GATE_B_EXECUTION_PACKAGE.md) | Definitive Gate B package; **CLOSED** / **NO-GO** |
| [`RELEASE_B_DEPLOYMENT_PACKAGE.md`](./RELEASE_B_DEPLOYMENT_PACKAGE.md) | Unified candidate identity, migrate rehearsal, **NO-GO** |
| [`RELEASE_B_RECONCILIATION_LEDGER.md`](./RELEASE_B_RECONCILIATION_LEDGER.md) | Approved vs excluded work |
| [`MEDIA_RECOVERY.md`](./MEDIA_RECOVERY.md) | Accepted isolated media restore |

**Gate A:** **GO** for cutover readiness; founder authorized; operator TTY cutover **pending**. Production signed-in login is **NOT VERIFIED**.

**Gate B / Release B:** **NO-GO**. Candidate `a191961f`, CI [`51291344289`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51291344289) success, BUILD `YYEdFxSit4ujyiLVVq87-`. Schema 61 ≠ production 42. 12B commercial acceptance **NOT COMPLETE**.

**Media recovery:** **ACCEPTED.** Preserve both labs.

## Host identities

| Surface | Identity |
|---|---|
| Production `:3001` / www | `998b841` / `GeUDPVA1srqOZmr7GsAjB` |
| Preview `:3000` / Tailscale `:8443` | `c1e88f98` / `nJPaPoDUN1DI9keYa-RsZ` |
| Release A staging `:3021` | `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_` |
| GitHub `main` | `8e44c9ea` — not deployed |
| Integration HEAD | `11acf31a` plus dirty tree — not what preview runs |
| Release B candidate | `a191961f` — published, not deployed |

Live `/dashboard` and `/admin` still redirect to localhost. `/tickets/catalogue` and `/shop` 404 on www and 200 on preview.
