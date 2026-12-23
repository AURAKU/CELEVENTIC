# Assignment 17 — corrective engineering continuation

**Captured:** 2026-12-23T11:17Z  
**Production cutover:** Gate A deployed. Live www is Release A `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_`. Gate B remains closed. Release B production deploy is **NO-GO**. Do not redeploy Gate A.

The live domain still does **not** serve the preview/candidate platform. Preview `:3000` serves `c1e88f98` / `nJPaPoDUN1DI9keYa-RsZ`. GitHub `main` and CI success are not production deployment.

| Document | Purpose |
|---|---|
| [**Assignment 18 index**](../assignment-18/README.md) | Final reconciliation, approval package, live parity (**P0**) |
| [`RELEASE_DASHBOARD.md`](./RELEASE_DASHBOARD.md) | Actual deployed version of every environment |
| [`VERSION_PARITY.md`](./VERSION_PARITY.md) | Commit, BUILD_ID, directory, database, and domain identity |
| [`VISUAL_FUNCTIONAL_PARITY.md`](./VISUAL_FUNCTIONAL_PARITY.md) | Route-by-route preview / production / candidate comparison |
| [`GATE_A_APPROVAL_PACKAGE.md`](./GATE_A_APPROVAL_PACKAGE.md) | P0 auth-origin repair; Release A is **not** the complete platform |
| [`GATE_B_EXECUTION_PACKAGE.md`](./GATE_B_EXECUTION_PACKAGE.md) | Definitive Gate B package; **CLOSED** / **NO-GO** |
| [`RELEASE_B_DEPLOYMENT_PACKAGE.md`](./RELEASE_B_DEPLOYMENT_PACKAGE.md) | Unified candidate identity, migrate rehearsal, **NO-GO** |
| [`RELEASE_B_RECONCILIATION_LEDGER.md`](./RELEASE_B_RECONCILIATION_LEDGER.md) | Approved vs excluded work |
| [`MEDIA_RECOVERY.md`](./MEDIA_RECOVERY.md) | Accepted isolated media restore |

**Gate A:** **Deployed.** Machine checks **PASS**. Production signed-in login is **NOT VERIFIED**. Do not redeploy.

**Gate B / Release B:** **NO-GO**. Candidate `a191961f`, CI [`51291344289`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51291344289) success, BUILD `YYEdFxSit4ujyiLVVq87-`. Schema 61 ≠ production 42. 12B commercial acceptance **NOT COMPLETE**.

**Media recovery:** **ACCEPTED.** Preserve both labs.

**Workstream C:** **PARTIALLY VERIFIED — LOCAL REMEDIATION IN PROGRESS.** Evidence: `/home/celeadmin/workstream-c/M4_LOCAL_VERIFICATION_20261223T1112Z.md`. M4-only Celeventic `a018c2d1` safe-fetch playbook: `/home/celeadmin/workstream-c/WORKSTREAM_C_RECONCILIATION.md`.

## Host identities

| Surface | Identity |
|---|---|
| Production `:3001` / www | `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_` |
| Preview `:3000` / Tailscale `:8443` | `c1e88f98` / `nJPaPoDUN1DI9keYa-RsZ` |
| Release A staging `:3021` | `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_` |
| GitHub `main` | `8e44c9ea` — not deployed |
| Integration HEAD | `11acf31a` plus dirty tree — not what preview runs |
| Release B candidate | `a191961f` — published, not deployed |

Live `/dashboard` and `/admin` now redirect to `https://www.celeventic.com/auth/login`. `/tickets/catalogue` and `/shop` still 404 on www and 200 on preview.
