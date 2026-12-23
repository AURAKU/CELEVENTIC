# 7. Backup restoration evidence

A backup is **verified** only after restoration succeeds.

## Database

| Item | Evidence |
|---|---|
| Job | `celeventic-db-backup.timer` hourly; `backup-database.py` uses SQLite backup API read-only on production |
| Latest hourly used | `/var/backups/celeventic/database/production-20261221-110008.db` |
| SHA-256 | `a2e726d4494d8f7bf937e3ec67f85c07c237e71d85d4958d218289da3a55a59e` |
| Job integrity | journal: INTEGRITY OK, FK violations 0 |
| Daily copies | `/var/backups/celeventic/daily/production-YYYYMMDD.db` through 2026-12-21 |
| Restore test | Copied backup to `/tmp/a15-restore-lab/restored.db` (mode 600). Checksum matched. Counts and aggregates matched live read-only production at test time. |
| Live DB after test | still 42 migrations, users 22 |

**Database backup restoration: VERIFIED** for this hourly file on this host.

This is a same-host restore into `/tmp`. It is not an off-host disaster-recovery drill.

## Media and configuration

| Item | Evidence |
|---|---|
| Job | `celeventic-assets-backup.service` exit 0 at 2026-12-21T02:15:12Z |
| Destination | `/var/backups/celeventic-assets` (directory mode `700`, owner root) |
| Listing / checksum / restore | **BLOCKED** — `celeadmin` cannot read the directory; `sudo` requires a password |
| Production uploads size | 759M under `public/uploads` |

**Media backup restoration: NOT VERIFIED.**

## Application artifact and host config

| Item | Evidence |
|---|---|
| Production BUILD dir backup | `/home/celeadmin/backups/celeventic-release-a-GeUDPVA1srqOZmr7GsAjB` exists (historical `.next`) |
| Nginx | `/etc/nginx/sites-enabled/celeventic` inspected; file backup restore not rehearsed this pass |
| systemd units | inspected; restore not rehearsed |
| Env files | production `.env` mode 600; **not copied into git or this report** |

**Application/config restore: PARTIAL** (artifact copy exists; restore boot not demonstrated this pass).

## Access

Database backups under `/var/backups/celeventic` are mode-restricted. Reports omit secrets. Host-only restore labs stay in `/tmp`.

## 2026-12-22 refresh

Read-only. No restore was re-run. No `sudo`. Media directory still unreadable.

| Item | 2026-12-22 evidence |
|---|---|
| Hourly DB job | `celeventic-db-backup.timer` last success **2026-12-22T11:00:08Z**, exit 0 |
| Latest hourly file | `/var/backups/celeventic/database/production-20261222-110008.db` size **19 693 568** bytes |
| Hourly sidecar SHA-256 | `5a338fb6de8a3d7b74ca002473ca95c3e3f61e01ef946ebf55e81a7742ebf1c6` |
| Daily copies | `production-20261222.db` exists, size **19 685 376** bytes |
| Restore test | **Not repeated.** Last restore **VERIFIED** remains the 2026-12-21 file `production-20261221-110008.db`. The 2026-12-22 backups are job-success evidence only, not a new restore drill. |
| Assets job | `celeventic-assets-backup.service` exit 0 at **2026-12-22T02:15:17Z** |
| Media listing / restore | **BLOCKED** — `celeadmin` cannot read `/var/backups/celeventic-assets` |

**Database backup restoration:** still **VERIFIED** only for the 2026-12-21 same-host `/tmp` drill.  
**Media backup restoration:** still **NOT VERIFIED**.  
Recommendation remains **NO-GO**.

## 2026-12-22T12:18Z freshness check (read-only)

No new restore drill. Opened the latest hourly backup copy read-only only.

| Item | Evidence |
|---|---|
| Latest hourly | `/var/backups/celeventic/database/production-20261222-120009.db` |
| Size / mtime | **19 697 664** bytes; **2026-12-22 12:00:09Z** |
| Sidecar SHA-256 | `be321b63630a46ec7c2c66e9d2dcf862dc28ca40d90f1d8ae009d1477fca59dc` — **matches** recomputed digest |
| `PRAGMA integrity_check` on backup copy | **ok** |
| Timer | `celeventic-db-backup.timer` **active**; job **Result=success** at 12:00Z |

## 2026-12-22 Workstream 6 refresh (11:52Z)

Read-only. Production `production.db` was not written, migrated, or replaced. `sqlite3` opened the hourly **backup copy** with URI `mode=ro`. No restore onto production. No `sudo` (`sudo -n` required a password). Production `:3001` PID `3532293` remained healthy (`998b841` / `GeUDPVA1srqOZmr7GsAjB`).

### Database backup freshness and integrity

| Item | 2026-12-22T11:52Z evidence |
|---|---|
| Timer | `celeventic-db-backup.timer` active; last trigger **2026-12-22T11:00:08Z**; next **12:00:00Z** |
| Job | exit 0; journal `INTEGRITY: OK`; `FOREIGN KEY VIOLATIONS: 0` |
| Latest hourly file | `/var/backups/celeventic/database/production-20261222-110008.db` |
| Size / mtime / mode | **19 693 568** bytes; **2026-12-22 11:00:08.603Z**; mode `600` `celeadmin:celeadmin` |
| Age at check | **52.2 minutes** (within the hourly window) |
| Sidecar | `production-20261222-110008.db.sha256` readable, 96 bytes |
| Sidecar SHA-256 | `5a338fb6de8a3d7b74ca002473ca95c3e3f61e01ef946ebf55e81a7742ebf1c6` |
| Recomputed SHA-256 | **match** |
| `PRAGMA integrity_check` on backup copy | **ok** |
| `PRAGMA foreign_key_check` on backup copy | **0** |
| Backup copy schema | `_prisma_migrations` **42**; last `20261204190000_celeyou_product_classification_and_authenticity`; `memory_books` absent |
| Backup copy counts | users 22 / events 11 / guests 648 / invitations 631 / guest_passes 626 / tickets 0 / payments 36 / wallets 10 |
| Backup copy aggregates | wallet balance sum 2700; payment amount sum 8727; audit_logs **8912** |
| Previous hourly | `production-20261222-100013.db` sidecar SHA-256 `ec312ad9…88ab` also matched |
| Hourly retention on disk | **49** `.db` files, **930M**, oldest `production-20261220-110013.db` (job keeps ~2 days) |
| Daily copies | `production-20261222.db` **19 685 376** bytes; hard-linked (nlink 2, inode 1713911) to hourly `production-20261222-000013.db`; daily dir **225M** |
| Daily range | `production-20261209.db` through `production-20261222.db` |
| File after read-only open | size, mtime, and SHA-256 unchanged |
| Restore drill this pass | **Not repeated.** Same-host `/tmp` restore remains **VERIFIED** only for 2026-12-21 file `production-20261221-110008.db` (leftover `/tmp/a15-restore-lab/restored.db` SHA-256 still `a2e726d4494d8f7bf937e3ec67f85c07c237e71d85d4958d218289da3a55a59e`, integrity ok) |

**Hourly DB backup freshness/integrity: VERIFIED** for the 11:00Z copy on this host.  
**A new 2026-12-22 restore drill: NOT RUN.**

Live `production.db` main-file `stat` stayed **19 685 376** bytes, mtime **2026-12-22 01:57:56Z**. WAL mtime moved during live HTTP probes; that is production serving traffic.

### Media restore

| Item | 2026-12-22T11:52Z evidence |
|---|---|
| Job | `celeventic-assets-backup.service` exit 0; unit inactive since **2026-12-22 02:15:17Z**; next timer **2026-12-23 02:15:00Z** |
| Destination | `/var/backups/celeventic-assets` mode `700`, owner `root:root`, mtime **2026-12-22 02:15:17Z** |
| Listing | **Permission denied** for `celeadmin` |
| Backup script | `/usr/local/lib/celeventic/backup-assets.sh` mode `700` root; unreadable without `sudo` |
| Production uploads | **759M** under `public/uploads` (live tree readable; backup tree is not) |

**Media backup restoration: BLOCKED / NOT VERIFIED.**

Isolated restore procedure for the founder (requires authorized root; do **not** overwrite live uploads):

1. Keep `:3001` running. Do not stop production for this drill.
2. As root, list `/var/backups/celeventic-assets` and identify the newest successful snapshot directory and any checksum/manifest files.
3. Copy that snapshot to an isolated lab such as `/tmp/a15-media-restore-lab` (mode 700). Do not copy into git.
4. Compare snapshot file counts, sizes, and checksums against a **read-only** inventory of `/home/celeadmin/apps/celeventic-production/public/uploads`. Sample invitation/media URLs if needed.
5. Confirm the isolated copy can be read by the application user. Do **not** rsync the snapshot over live `public/uploads`.
6. Record listing, checksum, and sample-read evidence in this file. Until that drill succeeds, media restore stays **NOT VERIFIED**.

### Off-host recovery

Observed on this host only. No customer data was uploaded anywhere.

| Copy | Location | Off-host? |
|---|---|---|
| Hourly + daily SQLite | `/var/backups/celeventic/{database,daily}` on `/dev/sda1` (**1.2G**) | No — same filesystem as production |
| Media/config job destination | `/var/backups/celeventic-assets` on `/dev/sda1` | No — same disk; contents unreadable here |
| Historical BUILD tree | `/home/celeadmin/backups/celeventic-release-a-GeUDPVA1srqOZmr7GsAjB` | No — same host |
| Isolated labs | `/tmp/a15-restore-lab`, `/tmp/a15-migrate-rehearsal*` | No — same host, ephemeral |

Missing from this user account: `rclone` / `restic` / `borg` / `aws` CLIs and configs; `celeadmin` crontab; remote backup mounts under `/mnt` or `/media`. `rsync` is installed; no off-host sync unit was observed. Provider disk snapshots were **not** inspectable from this account.

**Off-host disaster recovery: NOT IMPLEMENTED** in evidence available here. A disk or host loss would currently depend on copies that live on the same machine as production.

### Public links (read-only, production www)

`public-link-regression.sh` against `https://www.celeventic.com`: **24** rows; invitation slug/uniqueLink/event-day, `/e`, CeleYou `/u`, vendor, NFC, and guest QR **PASS**; unauth `/dashboard` and `/admin` still **307** to `https://localhost:3001/...` (`fail_origin=2`, script exit **1**). Tokens were redacted. Links were not modified.

Recommendation remains **NO-GO**.

## 2026-12-22T12:12Z follow-up

Read-only. Production `production.db` was not opened. Hourly file `production-20261222-120009.db` size **19 697 664** bytes, mtime **2026-12-22 12:00:09Z**. Sidecar SHA-256 `be321b63630a46ec7c2c66e9d2dcf862dc28ca40d90f1d8ae009d1477fca59dc` matched `sha256sum`. Copy `/tmp/a15-backup-integrity-20261222-1200/production-copy.db`: `PRAGMA integrity_check` **ok**, `foreign_key_check` empty, **42** migrations, last `20261204190000_celeyou_product_classification_and_authenticity`, **265** tables, `memory_books` absent, users 22 / events 11 / guests 648 / invitations 631 / guest_passes 626 / tickets 0 / payments 36 / wallets 10, wallet sum 2700, payment sum 8727, audit_logs 8912. Source backup SHA-256 unchanged after the copy check. Restore drill **not** re-run. Media restore still **BLOCKED**.
