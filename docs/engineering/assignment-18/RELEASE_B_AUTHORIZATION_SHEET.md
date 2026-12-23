# Release B — final authorization sheet

**Captured:** 2026-12-23T17:10Z  
**Administrator P0:** **CLOSED — ACCEPTED**  
**Cutover authorization:** **NOT GRANTED**  
**Live services:** not stopped  
**Live database:** schema 42, not migrated

## Release identity

| Field | Value |
|---|---|
| Commit | `e2518b707a5d7a5acca06dbabd20c445c9ee59f4` |
| BUILD_ID | `2zVi4Pdq32YKYfmRt_cjr` |
| Artifact SHA-256 | `f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8` |
| Password-hash baseline | `f01519512a869c276dc6765bf456773525542b6b20cc9adf30b9364b10650ff9` |
| User-id SHA | `838aa027f588072f991ebc28bb88e8627cfbd83ffa69a82fff51c71e8f40247b` |

## Script checksums

| Script | SHA-256 |
|---|---|
| `gate-b-cutover.sh` | `f3b5ed170e16104a68fe500e5034bcee682bdc15c7a71a05e2088c1bfcbd4854` |
| `gate-b-rollback.sh` | `23997cf6ff50e97fd9d82a74cbdd0c6821a23d0188dc4fabb62e167e06eebb14` |
| `gate-b-lib.sh` | `2b64c3d695076d840f67b2e0525739958c912b26a2a11b69fb9f43eafdcca370` |
| prisma-migrations content | `a2c376622dbc47d37b6a5d4db576994c63ff394f81a6d3581cdbaee300f2ebc9` |

## Founder action required

1. Administrator login is already accepted. Do not repeat admin diagnostics.
2. Accept limited-release honesty: D12B-01 and live money stay disabled.
3. Authorize the exact identity and checksums in [`RELEASE_B_CUTOVER_PREP.md`](./RELEASE_B_CUTOVER_PREP.md) §9, then run the deploy command from an interactive `sudo` session.
4. Do not paste overlay secrets into chat, git, or tickets.
