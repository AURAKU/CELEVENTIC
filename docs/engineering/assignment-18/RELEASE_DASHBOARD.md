# Release dashboard (Assignment 18)

**Last updated:** 2026-12-23T11:42Z  
**Assignment 17 dashboard:** [`../assignment-17/RELEASE_DASHBOARD.md`](../assignment-17/RELEASE_DASHBOARD.md) (historical Gate A / candidate detail)

## Live surfaces

| Surface | Commit | BUILD_ID | Notes |
|---|---|---|---|
| www / `:3001` | `c1c5b0f6` | `UmflPCxFWV_iMjl7_kGb_` | Release A — **Gate A complete** |
| Preview `:3000` | `c1e88f98` | `nJPaPoDUN1DI9keYa-RsZ` | Not production |
| `celeventic-worker` | Dec 9 tree | — | cwd `/home/celeadmin/apps/celeventic-production` |

## Release B candidate (not deployed)

| Field | Value |
|---|---|
| Ref | `release/a17-unified-candidate` |
| Commit | `a191961f` |
| BUILD_ID | `YYEdFxSit4ujyiLVVq87-` |
| CI | [`51291344289`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51291344289) success |
| Gate B | **CLOSED** |
| Addendum A | **PARTIAL** — see `ADDENDUM_A_*.md`; live provider credentials missing; `a191961f` is not the Addendum A final candidate |

## GitHub refs (HTTPS fetch 11:30Z)

| Ref | SHA |
|---|---|
| `main` | `8e44c9ea` |
| `integration/post-hetzner-migration` | `6a2b091c` |
| `release/a-auth-hotfix` | `c1c5b0f6` |

## Workspace

| Item | Value |
|---|---|
| Path | `/home/celeadmin/apps/celeventic-integration` |
| HEAD | `6a2b091c` (published integration; not preview, not www) |
| Porcelain | **487** |
| Parity vs www | **NOT ACHIEVED** (`/shop`, `/tickets/catalogue` **404** on www) |

## Database

| | Live | After Gate B (rehearsed) |
|---|---|---|
| Migrations | **42** | **61** |
| Users | **22** | **22** (rehearsal) |

## Next founder action

See [`RELEASE_B_PRODUCTION_APPROVAL_PACKAGE.md`](./RELEASE_B_PRODUCTION_APPROVAL_PACKAGE.md) §7–§8 — verify sign-in, then authorize exact triad or newer CI-green candidate.