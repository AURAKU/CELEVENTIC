# Assignment 17 — internal release dashboard

**Captured:** 2026-12-23T11:02Z  
**Rule:** a successful GitHub commit or CI run is **not** a production deployment.

Controlled workflow:

```text
Development → Integration → CI → Staging → Acceptance → Founder approval → Production → Live verification
```

## Currently deployed / running

| Environment | Commit | BUILD_ID | Deployed / started | Schema | Rollback available | Notes |
|---|---|---|---|---|---|---|
| Production `:3001` / www | `998b84157e11` | `GeUDPVA1srqOZmr7GsAjB` | built `2026-12-09`; started `2026-12-14T07:00:01Z` | 42 migrations | current live BUILD tree `/home/celeadmin/backups/celeventic-release-a-GeUDPVA1srqOZmr7GsAjB` | Old platform. Auth origin defect. |
| Preview `:3000` / Tailscale `:8443` | `c1e88f98dbd7` | `nJPaPoDUN1DI9keYa-RsZ` | built `2026-12-22T13:32:29Z`; started `2026-12-22T13:42:50Z` | integration-test.db | previous preview runtime dirs remain on disk | Newer platform. Not live. |
| Release A staging `:3021` | `c1c5b0f62091` | `UmflPCxFWV_iMjl7_kGb_` | started `2026-12-22T15:03:43Z` | lab DB | yes, isolated | Auth hotfix generation. Same page count as production. |
| Release B isolated | `a191961f` | `YYEdFxSit4ujyiLVVq87-` | CI `2026-12-23T08:53:13Z` success; rollback app health on 42-copy **VERIFIED** 11:01Z | 61 after copy migrate | isolated rollback copy at 42 | **Not deployed** |
| Worker | production cwd | — | `2026-12-14T06:59:56Z` | production.db | follows production | active |
| Leftover `:3010` | `6971fc1b` | `WbskCiM9RJfLrcyDoHXe5` | `2026-12-19` | 13A tree | n/a | Not a release environment |

## Source / publication, not runtimes

| Ref | Commit | CI | On production? |
|---|---|---|---|
| GitHub `main` | `8e44c9ea07f18fa236ec69c40aa187c9412c764d` | historical merge of integration | **No** |
| `integration/post-hetzner-migration` | `11acf31ad06b3e8bdeca2643eb328c1e035e7d3d` plus dirty porcelain 480 | not a deploy | **No** |
| `release/a-auth-hotfix` | `c1c5b0f62091457156807c9d200b653ad54be973` | Release A packaging | **No** — staging only |
| `release/a17-unified-candidate` | `a191961ff336b866b53213e96382913cc230d561` | [`51291344289`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51291344289) success | **No** |

## Public domains

All of `celeventic.com`, `www.celeventic.com`, `celeventic.org`, `www.celeventic.org`, `celeventic.online`, `www.celeventic.online` resolve to `157.180.67.194`. Apex and alias hosts 301 to `https://www.celeventic.com`. www proxies to production `:3001`.

## Gate status

| Gate | Status |
|---|---|
| Gate A | Founder authorized `c1c5b0f6`; cutover **not executed** (no TTY `sudo`; drop-in absent). See [`GATE_A_APPROVAL_PACKAGE.md`](./GATE_A_APPROVAL_PACKAGE.md). |
| Gate B | **CLOSED**. Release B **NO-GO**. See [`GATE_B_EXECUTION_PACKAGE.md`](./GATE_B_EXECUTION_PACKAGE.md) and [`RELEASE_B_DEPLOYMENT_PACKAGE.md`](./RELEASE_B_DEPLOYMENT_PACKAGE.md). |
| Media recovery | **ACCEPTED** |

## Drift controls

1. Record commit, BUILD_ID, artifact SHA-256, deploy timestamp, schema migration count, and rollback BUILD before any production change.
2. Compare www `/api/health` to the authorized candidate. If they differ, production was not updated.
3. Compare www homepage and missing-route probes (`/tickets/catalogue`, `/shop`) to the authorized platform. Health identity alone is insufficient.
4. Never point production at `integration-test.db`.
5. Never report GitHub `main` or a green CI run as live.
6. Keep preview, staging, and production identities on this dashboard after every authorized change.

## Release notes pointer

- Production now: December 9 Event OS generation `998b841`.
- Preview now: December 22 super-app preview `c1e88f98`.
- Release A: auth-origin hotfix `c1c5b0f6`, not yet on production.
- Release B: unified candidate `a191961f`, CI green, Gate B closed.
