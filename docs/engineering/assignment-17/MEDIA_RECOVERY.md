# Assignment 17 — media backup recovery continuation

**Captured:** 2026-12-23T09:09Z  
**Production deploy:** unauthorized. Gate A and Gate B remain closed.  
**This document does not authorize restore onto live uploads.**  
**Media recovery workstream: ACCEPTED.**

Reviewed isolated procedure: [`../assignment-16/FOUNDER_MEDIA_RESTORE.md`](../assignment-16/FOUNDER_MEDIA_RESTORE.md).  
Last independently accepted isolated restore PASS: snapshot `20261222-021513` at `2026-12-22T19:29:07Z` in [`../assignment-16/ASSIGNMENT_16_ACCEPTANCE.md`](../assignment-16/ASSIGNMENT_16_ACCEPTANCE.md).  
Preserve `/tmp/a16-media-restore-lab`. Do not delete, overwrite, or reuse it.  
Preserve `/tmp/a17-media-restore-lab-20261223`. Do not delete, overwrite, reuse, or re-run into it.

Do **not** repeat media backup discovery, checksum verification, or isolated restoration.

## Founder-verified source

| Item | Value | Status |
|---|---|---|
| `SNAPSHOT_ID` | `20261223-021501` | **VERIFIED** founder |
| `JOB_UTC` | `2026-12-23T02:15:06Z` | **VERIFIED** founder; matches `celeventic-assets-backup.service` `ExecMainExitTimestamp=2026-12-23 02:15:06 UTC` |
| `LAYOUT` | `media-uploads-subdir` | **VERIFIED** founder |
| Manifest | 435 entries PASS | **VERIFIED** founder |
| Media files | 421 | **VERIFIED** founder |
| Snapshot size | 987 MiB | **VERIFIED** founder |
| Restore pin | `2c7ba4b7a4838b67cf543f778099a5358b9102e184bd4607f0edfc3b8b5fd6ac` | **VERIFIED** worktree |
| Lab | `/tmp/a17-media-restore-lab-20261223` | **present** `700 root:root`, mtime `2026-12-23T08:37:30Z` |
| Restored snapshot path | `/tmp/a17-media-restore-lab-20261223/20261223T083730Z/snapshot` | founder-verified |
| Evidence | `/tmp/a17-media-restore-lab-20261223/20261223T083730Z/EVIDENCE.txt` | founder-verified |
| Old lab | `/tmp/a16-media-restore-lab` `700 root:root` mtime `2026-12-22T19:29:01Z` | preserved |
| Production | `998b841` / `GeUDPVA1srqOZmr7GsAjB` healthy | **VERIFIED** at 09:09Z |

Agent listing of `/var/backups/celeventic-assets` remains independently unread (`Permission denied`). That does not reopen discovery. Founder evidence is the identity source.

## Isolated restore result

Founder verified evidence at `2026-12-23T08:55:18.754Z`. Isolated media restoration is formally accepted. Restoration command completed successfully.

```text
snapshot_id=20261223-021501
layout=media-uploads-subdir
backup_job_utc=2026-12-23T02:15:06Z
runtime_identity=match
unsafe_count=0
checksum_missing=0
checksum_extra=0
checksum_mismatch=0
db_upload_missing=0
production_uploads_untouched=yes
verdict=PASS
```

Post-restoration production health: `ok=true`, `status=healthy`, commit `998b84157e110792693b12e3f72f402127d695ec`, BUILD `GeUDPVA1srqOZmr7GsAjB`, environment `production`. Rechecked at 09:09Z: production identity unchanged.

| Item | Value | Status |
|---|---|---|
| Founder execution | isolated restore of `20261223-021501` | **VERIFIED** founder evidence |
| Agent execution | not performed; not repeated | **NOT APPLICABLE** |
| Restore-acceptance blocker | closed | **ACCEPTED** |
| Live uploads restore | not authorized; not performed | **NOT APPLICABLE** |

Customer filenames are not recorded.

## Accepted script destination support

Inspected in full: [`../assignment-15/founder-media-restore-isolated.sh`](../assignment-15/founder-media-restore-isolated.sh). Worktree digest still equals the accepted pin. `--self-test` **PASS** at 2026-12-23T08:57Z. **No new pin is required.** Installed copy `/usr/local/lib/celeventic/founder-media-restore-isolated.sh` remains `700 root:root`; this account cannot hash it.

| Check | Result | Status |
|---|---|---|
| `CELEVENTIC_MEDIA_RESTORE_LAB` | overrides default `/tmp/a16-media-restore-lab` | **VERIFIED** source |
| `is_isolated_lab` | `/tmp/a17-media-restore-lab-20261223` matches `/tmp/*` | **VERIFIED** |
| Destination parent | `/tmp` is an allowed isolated parent; `/tmp` itself is not a valid lab | **VERIFIED** |
| Uniqueness vs old lab | new path is not equal to `/tmp/a16-media-restore-lab` | **VERIFIED** |
| Destination | dest exists as a `700 root:root` directory and is not a symlink | dest **present**; do not delete or reuse |
| Path / symlink / production overlap | canonicalize refuses non-absolute paths, symlink dest, and production overlap | **VERIFIED** source |
| Cleanup | production drill removes only `/tmp/a16c-restore-preflight.*`; it does not delete the old lab, live uploads, production DB, or config | **VERIFIED** source |
| Default lab hazard | omitting `CELEVENTIC_MEDIA_RESTORE_LAB` would target the old lab | **VERIFIED** source |

## Historical restore command

The founder already executed the isolated restore. Do **not** re-run it. The exact command remains on record only:

```bash
PIN=2c7ba4b7a4838b67cf543f778099a5358b9102e184bd4607f0edfc3b8b5fd6ac
test ! -e /tmp/a17-media-restore-lab-20261223
test ! -L /tmp/a17-media-restore-lab-20261223
test "$(sudo sha256sum /usr/local/lib/celeventic/founder-media-restore-isolated.sh | awk '{print $1}')" = "$PIN"
sudo env \
  CELEVENTIC_FOUNDER_AUTHORIZE_MEDIA_RESTORE_DRILL=1 \
  CELEVENTIC_MEDIA_RESTORE_SCRIPT_SHA256="$PIN" \
  CELEVENTIC_MEDIA_BACKUP_JOB_UTC=2026-12-23T02:15:06Z \
  CELEVENTIC_MEDIA_SNAPSHOT_ID=20261223-021501 \
  CELEVENTIC_MEDIA_SNAPSHOT_LAYOUT=media-uploads-subdir \
  CELEVENTIC_MEDIA_RESTORE_LAB=/tmp/a17-media-restore-lab-20261223 \
  bash /usr/local/lib/celeventic/founder-media-restore-isolated.sh
```

The destination is present. Do not execute that command again.

## PASS rules

Founder-verified evidence contains all mandatory keys, including `verdict=PASS`, matching snapshot/job/layout, checksum zeros, `unsafe_count=0`, `db_upload_missing=0`, `runtime_identity=match`, and `production_uploads_untouched=yes`. Media recovery is **ACCEPTED**.

Preserve both `/tmp/a16-media-restore-lab` and `/tmp/a17-media-restore-lab-20261223`. Do not copy either lab onto live uploads.

## What remains independently verified without sudo

| Item | Evidence | Status |
|---|---|---|
| Assets job | `Result=success`, exit 0, `2026-12-23 02:15:06 UTC` | **VERIFIED** |
| Backup directory metadata | `/var/backups/celeventic-assets` mode `700`, owner `root:root` | **VERIFIED** |
| Agent listing of snapshots | `celeadmin` still receives `Permission denied` | independently unread; identity is founder-verified |
| Live uploads | `public/uploads` mode `700 celeadmin:celeadmin`; **396** files at 09:09Z | **VERIFIED** live tree |
| Live DB refs vs live files | restore-script regex previously **127** refs, **127** present, **0** missing | **VERIFIED** live consistency; not re-drilled this pass |
| Sample media | loopback `:3001` and `https://www.celeventic.com` poster JPEG HTTP 200 at 09:05Z | **VERIFIED** |
| Restore script pin | worktree SHA-256 equals accepted pin | **VERIFIED** |
| Isolated restore | founder-verified PASS at 08:55:18.754Z | **ACCEPTED** |

Gate A cutover maps **live** `public/uploads`. It does not restore media from `/var/backups/celeventic-assets`.
