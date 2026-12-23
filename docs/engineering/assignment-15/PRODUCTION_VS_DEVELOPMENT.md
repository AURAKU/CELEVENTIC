# 1. Production versus development comparison

**Captured:** 2026-12-21T11:20Z · read-only · production not mutated

## Runtime identity

| Surface | Commit | BUILD_ID | Process | Health |
|---|---|---|---|---|
| Public production `https://www.celeventic.com` → `127.0.0.1:3001` | `998b84157e110792693b12e3f72f402127d695ec` | `GeUDPVA1srqOZmr7GsAjB` | `celeventic.service` PID `3532293`, cwd `/home/celeadmin/apps/celeventic-production`, started 2026-12-14T07:00:01Z | healthy |
| Private preview `:3000` / tailnet `:8443` | `374a01a7d37d4f8c00cfe58e2628815a89dc5e31` | `qAwRHu0suSgRofd1KSHXb` | PID `2691803`, runtime dir `celeventic-preview-runtime-qAwRHu0suSgRofd1KSHXb`, HTTPS env restart 2026-12-21T10:11:29Z | healthy |
| Integration git HEAD / origin | `d005215669207ce623d38ba4ea3415872da5f8ad` | none | working tree dirty (~460 paths) | source only |
| GitHub `main` (`git ls-remote`) | `2077808a822992b7bba4196fe30c749653223bad` | not this running process | merge 2026-12-13 of `fcef9138` + `eb229ad4` | **not deployed** |
| Local stale `origin/main` ref | `fcef9138` | — | fetch refspec does not update `origin/main` | tracking drift |
| Release A local branch `release/a-auth-hotfix` | `c1c5b0f62091457156807c9d200b653ad54be973` | local pack dir exists; **no GitHub branch** | worktree `/home/celeadmin/apps/celeventic-release-a-998b841` | **BLOCKED** publish |
| Lab `:3010` | 13a worktree `celeventic-13a-6971fc1b` | — | PID `1750468` | leftover lab, not production |

Production is **998b841**. GitHub `main` is **2077808a**, which is **not** the running production process. Preview is **374a01a7**, which is **not** integration HEAD.

## Databases and storage

| Store | Production | Integration / preview |
|---|---|---|
| Primary app DB | SQLite `file:/home/celeadmin/apps/celeventic-production/prisma/production.db` (**19 685 376** bytes, mtime 2026-12-22 01:57Z; 2026-12-21 capture was 19 656 704). Size/mtime change is live customer activity, not an Assignment 15 write. | SQLite `prisma/integration-test.db` (lab). **Not** a production replica. |
| CeleWallet | Production `.env` has **no** `CELEWALLET_DATABASE_URL`. SQLite still has `wallets` / `wallet_transactions`. Host Postgres listens on `5432` and sandbox `55432`. | `CELEWALLET_DATABASE_URL` → `127.0.0.1:55432/celewallet_sandbox` |
| Media | `/home/celeadmin/apps/celeventic-production/public/uploads` **759M** | Separate preview/integration trees |
| Schema history | `_prisma_migrations` **42** rows; last `20261204190000_celeyou_product_classification_and_authenticity` | Integration DB has **no** `_prisma_migrations` table (created outside migrate history). Repo has **57** migration folders. |

## Environment (names only)

Production systemd sets `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` to `https://www.celeventic.com`, `AUTH_TRUST_HOST=true`, `PORT=3001`. Production `.env` contains 9 keys. Preview process has a much larger env, including preview HTTPS origin and `CELEME_CALLS_*`.

Nginx `www.celeventic.com` proxies to `127.0.0.1:3001` and **does** set `Host` and `X-Forwarded-Host` to `$host`. Apex and alias domains 301 to `https://www.celeventic.com`.

## Workers and jobs

| Worker | Status |
|---|---|
| `celeventic-worker.service` video jobs | active, production cwd |
| ClamAV + integration `media-scan-worker.ts` | running |
| `celeventic-db-backup.timer` | hourly; last success 2026-12-21T11:00:08Z |
| `celeventic-assets-backup.timer` | daily 02:15Z; last exit 0 at 2026-12-21T02:15:12Z |
| Preview systemd unit `celeventic-integration-preview.service` | **inactive**; preview is a manual runtime |

## Capacity

| Resource | Value |
|---|---|
| CPU | 8 cores, load ~0.38 |
| RAM | 15 GiB, ~10 GiB available |
| Swap | 8 GiB; **2750–3114 MiB used** during this pass (gate max 2048) |
| Disk `/` | 301G, 118G available (60% used) |

## Uncommitted development

Working tree has hundreds of modified and untracked files unrelated to a production cut. Those changes are **not** in the running production BUILD and **not** a release candidate.

## Features in development but not in production (summary)

Integration schema has **61 tables** absent from production, including CeleMe groups/attachments, CelePocket, commerce, CeleRewards, CeleFind, ticket venue layouts, MemoryBook (`memory_books` and related), CelePalm, WebAuthn/passkeys, and `celeme_call_sessions`.

Production still serves the 2026-12-09 BUILD. GitHub `main` moving to `2077808a` on 2026-12-13 did **not** change the running process.

## 2026-12-22 refresh

Read-only live check. Production process, preview process, and git HEAD were not restarted or rewritten.

| Surface | 2026-12-22 live |
|---|---|
| Production `:3001` and `https://www.celeventic.com/api/health` | healthy; commit `998b84157e110792693b12e3f72f402127d695ec`; BUILD `GeUDPVA1srqOZmr7GsAjB`; next-server PID `3532293` still up since 2026-12-14 |
| Preview `:3000` | healthy; commit `374a01a7d37d4f8c00cfe58e2628815a89dc5e31`; BUILD `qAwRHu0suSgRofd1KSHXb`; PID `2691803` |
| Integration HEAD | still `d005215669207ce623d38ba4ea3415872da5f8ad`; dirty paths **463** |
| GitHub `main` | still `2077808a822992b7bba4196fe30c749653223bad` (public API). **Not** the running production process |
| Release A | local `release/a-auth-hotfix` = `c1c5b0f62091457156807c9d200b653ad54be973` in worktree `/home/celeadmin/apps/celeventic-release-a-998b841`. GitHub branch and commit **404 / not found** |
| `production.db` `stat` only | `/home/celeadmin/apps/celeventic-production/prisma/production.db` size **19 685 376** bytes, mtime **2026-12-22 01:57:56Z**. WAL present. This pass did not open SQLite |
| Hourly DB backup last success | **2026-12-22T11:00:08Z** (table above still shows the 2026-12-21 capture) |
| Assets backup last success | **2026-12-22T02:15:17Z** |
| Swap gate | `available=10845 MiB`, `swap_used=3170 MiB` → **REFUSE** |
| Disk `/` | 301G, 117G free, 60% used |

The backup-timer rows in the 2026-12-21 table are stale as a live “last success” reading. Identity of production vs GitHub `main` vs preview vs Release A is otherwise unchanged. Recommendation remains **NO-GO**.

## 2026-12-22T12:12Z follow-up

| Surface | 2026-12-22T12:12Z live |
|---|---|
| Production | still healthy `998b841` / `GeUDPVA1srqOZmr7GsAjB`; PID `3532293` |
| Preview | still healthy `374a01a7` / `qAwRHu0suSgRofd1KSHXb`; PID `2691803` |
| Integration origin | `52e048a34d64c2972708c5b336ca70d95ddbb15e`; dirty paths **461** |
| GitHub `main` | still `2077808a822992b7bba4196fe30c749653223bad`; not the running production process |
| Release A origin | `c1c5b0f62091457156807c9d200b653ad54be973` present on `release/a-auth-hotfix` |
| Hourly DB backup | `production-20261222-120009.db` **19 697 664** bytes; SHA-256 `be321b63630a46ec7c2c66e9d2dcf862dc28ca40d90f1d8ae009d1477fca59dc` |
| Swap gate | `available=10716 MiB`, `swap_used=3175 MiB` → **REFUSE** |

Production identity is unchanged. Integration and Release A source tips on GitHub have moved. Preview was not promoted. Recommendation remains **NO-GO** for production.
