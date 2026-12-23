# Release dashboard (Assignment 18)

**Last updated:** 2026-12-23T22:30Z  
**Gate B prep (current):** [`MAIN_POST_18C_GATE_B_PREP.md`](./MAIN_POST_18C_GATE_B_PREP.md) + on-server `/home/celeadmin/celeventic-release-artifacts/release-main-67a8f126/GATE_B_PREP.md`  
**Historical frozen package:** [`RELEASE_B_CUTOVER_PREP.md`](./RELEASE_B_CUTOVER_PREP.md) (`e2518b70` — do not cutover)  
**Administrator P0:** **CLOSED — ACCEPTED**

## Live surfaces

| Surface | Commit | BUILD_ID | Notes |
|---|---|---|---|
| www / `:3001` | `c1c5b0f6` | `UmflPCxFWV_iMjl7_kGb_` | Release A — Gate A; admin login **ACCEPTED** |
| Preview `:3000` | `c1e88f98` | `nJPaPoDUN1DI9keYa-RsZ` | Not production |
| `celeventic-worker` | Dec 9 tree | — | cwd `/home/celeadmin/apps/celeventic-production` |

## Release B candidate — main `67a8f126` (not deployed)

| Field | Value |
|---|---|
| Commit | `67a8f1266da2f5a7c7cee2f00b554d89845cd20c` |
| BUILD_ID | `I4RJZk9sV-ZdujRtL9vhC` |
| Artifact SHA-256 | `688767179b01c01f28809d33cc847d56f213f3f2369155d39bef4157d0a282f5` |
| Main CI | [51444856954](https://github.com/AURAKU/CELEVENTIC/actions/runs/51444856954) SUCCESS |
| Gate B | **CLOSED** |
| Cutover scripts | on-server `release-main-67a8f126/scripts/`; **NO-GO** until founder authorization of this triad |

## Frozen Release B `e2518b70` (historical — superseded for cutover)

| Field | Value |
|---|---|
| Commit | `e2518b707a5d7a5acca06dbabd20c445c9ee59f4` |
| BUILD_ID | `2zVi4Pdq32YKYfmRt_cjr` |
| Artifact SHA-256 | `f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8` |

## Database (fresh preflight copy 17:10Z)

| | Live | Isolated migrate copy |
|---|---|---|
| Migrations | **42** | **61** |
| Users | **22** | **22** |
| User-id SHA | `838aa027…` | unchanged |
| Password-hash SHA | `f0151951…` | unchanged on copy |

## Next founder action

1. Written Gate B approval for triad `67a8f126` / `I4RJZk9sV-ZdujRtL9vhC` / artifact SHA above (not `e2518b70`).
2. `PREFLIGHT_ONLY` then full cutover per on-server `GATE_B_PREP.md` from an interactive sudo session.

Unsigned = no production execution.
