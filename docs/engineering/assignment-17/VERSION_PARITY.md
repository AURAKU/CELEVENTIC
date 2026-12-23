# Assignment 17 — exact version parity

**Captured:** 2026-12-23T11:02Z  
**Production mutated:** no  
**GitHub publication is not production deployment.**

The founder observation is correct: `localhost:3000` and the Tailscale preview are a newer application than `https://www.celeventic.com`. The live domain still serves production `998b841` / `GeUDPVA1srqOZmr7GsAjB`, built `2026-12-09` and running since `2026-12-14`.

## Running identities

| Surface | Commit | BUILD_ID | Directory / listen | Database | Env / origin | Started |
|---|---|---|---|---|---|---|
| Development preview `:3000` | `c1e88f98dbd7fa51e217ac1909057d66aa31877d` | `nJPaPoDUN1DI9keYa-RsZ` | `/home/celeadmin/apps/celeventic-preview-runtime-RsZ/runtime-integration-c1e88f98dbd7-nJPaPoDUN1DI9keYa-RsZ` · `127.0.0.1:3000` | `file:/home/celeadmin/apps/celeventic-integration/prisma/integration-test.db` | `CELEVENTIC_APP_ENV=preview`; `NEXTAUTH_URL=https://celeventic-dev-01.tailb4e137.ts.net:8443` | `2026-12-22T13:42:50Z` |
| Tailscale preview | same as `:3000` | same | `https://celeventic-dev-01.tailb4e137.ts.net:8443` → preview runtime | same integration-test DB | Tailscale bind `100.122.79.46:8443` | same process |
| Production `:3001` | `998b84157e110792693b12e3f72f402127d695ec` | `GeUDPVA1srqOZmr7GsAjB` | `/home/celeadmin/apps/celeventic-production` · `127.0.0.1:3001` | `file:/home/celeadmin/apps/celeventic-production/prisma/production.db` via `.env` | `NEXTAUTH_URL=https://www.celeventic.com` | `2026-12-14T07:00:01Z` |
| `www.celeventic.com` | same as `:3001` | same | nginx `proxy_pass http://127.0.0.1:3001` | production.db | public HTTPS | same |
| `celeventic.com` | 301 → www | — | nginx | — | intended canonical redirect | **VERIFIED** |
| `celeventic.org` / `www.celeventic.org` | 301 → www | — | nginx | — | intended canonical redirect | **VERIFIED** |
| `celeventic.online` / `www.celeventic.online` | 301 → www | — | nginx | — | intended canonical redirect | **VERIFIED** |
| Release A staging `:3021` | `c1c5b0f62091457156807c9d200b653ad54be973` | `UmflPCxFWV_iMjl7_kGb_` | `/home/celeadmin/apps/celeventic-release-a-runtime-UmflPCxFWV_iMjl7_kGb_/runtime-release-a-c1c5b0f62091-UmflPCxFWV_iMjl7_kGb_` | isolated lab DB `/tmp/release-a-auth-lab-20261222/lab.db` | `NEXTAUTH_URL=https://www.celeventic.com` | `2026-12-22T15:03:43Z` |
| Latest Release B candidate | `a191961ff336b866b53213e96382913cc230d561` | `YYEdFxSit4ujyiLVVq87-` | artifact `/tmp/a17-rc-artifact-a191961f`; isolated boot `:3038` during this pass, then stopped | migrated production **copy** only | lab origin `http://127.0.0.1:3038` | not deployed |
| GitHub `main` | `8e44c9ea07f18fa236ec69c40aa187c9412c764d` | not a runtime | `refs/heads/main` | — | not deployed | ls-remote 11:02Z |
| Integration branch | `11acf31ad06b3e8bdeca2643eb328c1e035e7d3d` | not the preview BUILD | live dirty workspace `/home/celeadmin/apps/celeventic-integration` | `integration-test.db` used by preview | porcelain **480** (11:02Z) | HEAD is **not** what `:3000` runs |
| Unified candidate branch | `a191961ff336b866b53213e96382913cc230d561` | `YYEdFxSit4ujyiLVVq87-` | `/tmp/a17-rc-worktree` | not production | CI [`51291344289`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51291344289) success | not deployed |

Leftover unrelated listener: `:3010` is Assignment 13A tree `6971fc1b` / `WbskCiM9RJfLrcyDoHXe5` in `/home/celeadmin/apps/celeventic-13a-6971fc1b`. It is not preview, not production, and not Release B.

`celeventic-preview.service` is inactive. Preview `:3000` is a long-running `next-server` started `2026-12-22`.

## Git distance (do not treat as deployed)

| From → to | Commits |
|---|---|
| production `998b841` → preview `c1e88f98` | 422 |
| preview `c1e88f98` → candidate `a191961f` | 21 |
| production `998b841` → candidate `a191961f` | 443 |
| GitHub `main` `8e44c9ea` → candidate `a191961f` | 22 |

`origin/main` is **not** production. Production is an older December 9 build. Preview is **not** live integration HEAD `11acf31a`. Candidate `a191961f` is published and CI-green, and is **not** on `:3001` or www.

## Source page census

| Tree | `page.tsx` routes |
|---|---|
| Production / Release A runtime | **191** |
| Preview runtime `c1e88f98` | **235** |
| Live dirty integration source | **235** |
| Candidate `a191961f` | **235** |

Preview/candidate have **44** pages absent from production, including `/shop`, `/tickets/catalogue`, `/venues`, `/studio/memorybook`, `/dashboard/celepocket`, `/dashboard/celepay`, `/dashboard/ticketing/studio`, `/admin/celeme`. Full list is in the route inventory comparison at 10:20Z.

Release A has the production page count. Gate A restores auth origin. It does **not** deliver the preview/candidate platform.

## Homepage identity

| Surface | HTTP | HTML length | SHA-256 prefix | First viewport |
|---|---|---|---|---|
| Preview `:3000` and Tailscale `:8443` | 200 | 494269 | `539320a605817546` | CeleYou super-app home; nav Home / Services / Events / Discover |
| Production `:3001` and www | 200 | 376330 | `29ef9e1374f0db88` | Older “Intelligent Event Operating System” landing; nav Services / Invitations / Marketplace / Pricing |
| Release A `:3021` | 200 | 376330 | `e8228302220bef6b` | Same generation as production; hash differs by BUILD_ID payload |
| Candidate `:3038` isolated | 200 | ~1.57–1.72 MiB | `27af09f42830fda8` | CeleYou super-app home; not the production landing |

www HTML does **not** contain CelePocket, MemoryBook, CelePay, or CeleMe. Preview and candidate HTML do.

Evidence lab: `/tmp/a17-parity-20261223T102128Z/`. Screenshots under `shots/`.

## What this means for delivery

1. Successful GitHub CI on `a191961f` did not change www.
2. Preview `:3000` is the current approved development experience, and it is not live.
3. Release A is an authentication-origin hotfix of the old production generation.
4. Complete platform delivery requires Release B (or a later unified candidate) after Gate B acceptance, migration rehearsal, and founder authorization.
5. Customer data stays on `production.db`. Preview uses `integration-test.db`. Those databases must never be swapped.
