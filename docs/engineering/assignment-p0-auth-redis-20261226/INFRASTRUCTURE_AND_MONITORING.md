# Permanent infrastructure correction — 2026-12-26

**Production redeploy:** not performed (founder restriction).

## Version-controlled artifacts

| Path | Role |
|------|------|
| `scripts/systemd-dropin-precedence.py` | Lexical merge, archive superseded `zz-*` runtime drop-ins, install `zzz-active-release*.conf`, snapshot/restore/simulate |
| `scripts/__tests__/systemd-dropin-precedence.test.py` | Proves `zz-rc-post135` overrode `zz-rc-c8a75184`; canonical `zzz-` wins; rollback restores previous WD |
| `deploy/systemd/canonical/*.template` | Web and worker drop-in templates (`__RELEASE_RUNTIME_WD__`) |
| `npm run test:auth` (existing CI job) | Runs P0 Redis regression tests and `systemd-dropin-precedence.test.py`. |
| Live systemd mutation | `apply`/`restore` require `--allow-live`; **CI always refuses**. `apply` writes `archive/pre-apply` first; `restore` writes `<snapshot>.pre-restore` first. Exclusive flock is keyed on the web+worker directories and is never created inside a drop-in dir. Archive/out paths under `/etc/systemd` are refused even with `--allow-live`. `network.conf` is never archived. Paths containing `..` are refused. Merge of this PR does **not** deploy or restart production. GitHub `CI` on `main` sets `deploy=false` and uses `permissions: contents: read` only. |

## Canonical live drop-ins (host, not mutated by this PR)

Web: `/etc/systemd/system/celeventic.service.d/zzz-active-release.conf`  
Worker: `/etc/systemd/system/celeventic-worker.service.d/zzz-active-release-worker.conf`  
Preserved: `network.conf`  
Archived at cutover: `zz-rc-post135.conf`, `zz-rc-c8a75184.conf` and worker twins

Preflight: `simulate` then `assert_effective` WorkingDirectory + ExecStart contain the verified overlay. Artifact identity remains the runtime directory name (`c8a751845cf9-ynOItd0kNsKGxdIM3g4j6`).

## Host monitoring and backups (verified 2026-12-26)

| Control | Evidence |
|---------|----------|
| Disk | `/` 301G, 60% used, 118G free |
| Inodes | 15% used |
| Memory / swap | 15Gi RAM (~9.2Gi available); 8Gi swap, 3.5Gi used |
| Web / worker | `celeventic.service` and `celeventic-worker.service` active; `/api/health` 200 |
| DB backup timer | `celeventic-db-backup.timer` hourly; last Result=success |
| Assets backup timer | `celeventic-assets-backup.timer` daily; last Result=success |
| Destructive cleanup | none introduced |

External alert delivery and isolated restore drills remain **PARTIAL** (timers succeed; restore test not re-run in this assignment). Retention is the existing backup units — not expanded here.

Active runtimes and uncommitted development worktrees were not deleted.
