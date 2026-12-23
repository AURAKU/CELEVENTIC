# Assignment 18C — main `67a8f126` Gate B preparation (supersedes frozen `e2518b70` for new cutover)

**Status:** Gate B **CLOSED** — preparation and CI only; production cutover **not** executed.  
**Captured:** 2026-12-23 (post PR [#133](https://github.com/AURAKU/CELEVENTIC/pull/133) merge)

## What changed in 18A → 18C

| Step | Outcome |
|---|---|
| 18A | CI password-reset hang diagnosed (fixture/redis teardown; not app regression) |
| 18B | Test-only fix merged via PR #133 |
| 18C | `main` advanced; full main CI success; CI artifact staged on Hetzner |

Frozen Release B [`RELEASE_B_CUTOVER_PREP.md`](./RELEASE_B_CUTOVER_PREP.md) and `release-b-e2518b70` scripts remain **historical** and **must not** be edited or used for the next authorized cutover.

## Authoritative deploy identity (use only this triad)

| Field | Value |
|---|---|
| Commit | `67a8f1266da2f5a7c7cee2f00b554d89845cd20c` |
| BUILD_ID | `I4RJZk9sV-ZdujRtL9vhC` |
| Artifact SHA-256 | `688767179b01c01f28809d33cc847d56f213f3f2369155d39bef4157d0a282f5` |
| Main CI | [51444856954](https://github.com/AURAKU/CELEVENTIC/actions/runs/51444856954) SUCCESS |

## On-server execution package (not in git tree)

| Item | Path |
|---|---|
| Artifact + evidence | `/home/celeadmin/celeventic-release-artifacts/release-main-67a8f126/` |
| Procedure | `/home/celeadmin/celeventic-release-artifacts/release-main-67a8f126/GATE_B_PREP.md` |
| Cutover / rollback scripts | `…/release-main-67a8f126/scripts/gate-b-cutover.sh` (retargeted triad) |
| Pinned SQL migrations | `…/release-main-67a8f126/prisma-migrations` |

Repo copies under [`scripts/`](./scripts/) still pin frozen `e2518b70` for audit trail parity with the historical cutover package.

## Authorization environment

```bash
export CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B=1
export CELEVENTIC_GATE_B_COMMIT=67a8f1266da2f5a7c7cee2f00b554d89845cd20c
export CELEVENTIC_GATE_B_BUILD_ID=I4RJZk9sV-ZdujRtL9vhC
export CELEVENTIC_GATE_B_ARTIFACT_SHA=688767179b01c01f28809d33cc847d56f213f3f2369155d39bef4157d0a282f5
```

Preflight (no freeze, migrate, or deploy): add `CELEVENTIC_GATE_B_PREFLIGHT_ONLY=1` and run the **on-server** `gate-b-cutover.sh` path above. Full steps: on-server `GATE_B_PREP.md`.

## Read-only readiness snapshot (2026-12-23)

Artifact and migration tree checksums match the cutover script pins; live DB schema **42**; uploads **396** files; Gate A on www; preview `:3000` unchanged; Redis PONG; overlay `gate-b-runtime.env` mode **600** with `REDIS_URL` and `ENCRYPTION_KEY`; production `.env` has **no** `ENCRYPTION_KEY`. Official script preflight awaits founder `CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B=1`.

## Remaining blockers

1. Written Gate B approval for **this** triad (not `e2518b70`).
2. Official `PREFLIGHT_ONLY` then scheduled cutover from on-server scripts.
3. Customer password-reset email still depends on live Resend (separate).
4. PR [#132](https://github.com/AURAKU/CELEVENTIC/pull/132) **OPEN** (superseded skip-based CI fix — close when founder chooses).

## Rollback reference (pre-cutover www)

Gate A: `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_`. Gate A runtime is **unsafe** against schema **61** after live migrate; see on-server `gate-b-rollback.sh` post-reopen rules.