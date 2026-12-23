# Release dashboard (Assignment 18)

**Last updated:** 2026-12-23T17:10Z  
**Cutover preparation:** [`RELEASE_B_CUTOVER_PREP.md`](./RELEASE_B_CUTOVER_PREP.md)  
**Administrator P0:** **CLOSED — ACCEPTED**

## Live surfaces

| Surface | Commit | BUILD_ID | Notes |
|---|---|---|---|
| www / `:3001` | `c1c5b0f6` | `UmflPCxFWV_iMjl7_kGb_` | Release A — Gate A; admin login **ACCEPTED** |
| Preview `:3000` | `c1e88f98` | `nJPaPoDUN1DI9keYa-RsZ` | Not production |
| `celeventic-worker` | Dec 9 tree | — | cwd `/home/celeadmin/apps/celeventic-production` |

## Release B candidate (not deployed)

| Field | Value |
|---|---|
| Commit | `e2518b707a5d7a5acca06dbabd20c445c9ee59f4` |
| BUILD_ID | `2zVi4Pdq32YKYfmRt_cjr` |
| Artifact SHA-256 | `f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8` |
| Password-hash baseline | `f01519512a869c276dc6765bf456773525542b6b20cc9adf30b9364b10650ff9` |
| Gate B | **CLOSED** |
| Cutover scripts | prepared; production **NO-GO** until founder authorization of the checksums in the cutover prep |

## Database (fresh preflight copy 17:10Z)

| | Live | Isolated migrate copy |
|---|---|---|
| Migrations | **42** | **61** |
| Users | **22** | **22** |
| User-id SHA | `838aa027…` | unchanged |
| Password-hash SHA | `f0151951…` | unchanged on copy |

## Next founder action

Authorize the exact block in [`RELEASE_B_CUTOVER_PREP.md`](./RELEASE_B_CUTOVER_PREP.md) §9, then run the deploy command from an interactive sudo session. Unsigned = no production execution.
