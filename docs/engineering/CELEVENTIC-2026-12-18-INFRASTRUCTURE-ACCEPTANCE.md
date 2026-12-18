# CELEVENTIC — Infrastructure, Repository & Engineering Stability Acceptance

**Reporting period:** 18–25 December 2026  
**Parent company:** Aura Group Innovative (AGI)  
**Assignment:** 01 — Infrastructure, Repository and Engineering Stability  
**Captured at:** 2026-12-18T14:01:43+00:00 (UTC)  
**Host:** `celeventic-dev-01`  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Evidence package:** `artifacts/weekly-acceptance/INFRASTRUCTURE-ACCEPTANCE-2026-12-18.zip`

Classifications used: **VERIFIED** · **IMPLEMENTED — VERIFICATION PENDING** · **PARTIAL** · **BLOCKED** · **NOT IMPLEMENTED** · **NOT APPLICABLE**

Every **VERIFIED** claim below cites supporting evidence under `artifacts/weekly-acceptance/infra-2026-12-18/`.

---

## 1. Authoritative environment

| Item | Actual value | Classification |
|------|--------------|----------------|
| Workspace | `/home/celeadmin/apps/celeventic-integration` | **VERIFIED** |
| Branch | `integration/post-hetzner-migration` | **VERIFIED** |
| Local HEAD | `a26fe744ad8ae10421951cfb78e3fe5c9e74b367` | **VERIFIED** |
| Origin URL | `git@github.com:AURAKU/CELEVENTIC.git` | **VERIFIED** |
| Cached remote tip | `ff9a5e86d056ac60eb53b35a71c488b7276c32e4` | **PARTIAL** (stale until fetch succeeds) |
| Ahead / behind (cached) | ahead **8**, behind **0** | **PARTIAL** |
| Historical creative checkpoint | `a26fe744` — matches current HEAD | **VERIFIED** |
| Historical creative build | `audhE2iniLkyrJUs4KNfp` — matches live integration `/api/health` | **VERIFIED** |
| Working tree | Dirty: modified tracked + large untracked (artifacts, `.next-*`, `.cursor/`) | **VERIFIED** — work preserved; nothing discarded |

**Outgoing commits (local only, not on remote as of cached tip):**

1. `2003682b` fix(acceptance): secure lab seed and MemoryBook publish path  
2. `3d130940` feat(ticketing): template-first preview, guest pass shell, designed PDF export  
3. `631f7b11` docs(ticketing): Assignment 01 evidence, Guide, and preview-admission hardening  
4. `17a01000` docs(ticketing): record Assignment 01 follow-up checkpoint identity  
5. `0d2196f9` fix(ticketing): stamp published design revisions on issued tickets  
6. `21a14c1a` docs(ticketing): record design-linkage checkpoint identity  
7. `87fcafe3` fix(ticketing): correct Atelier preview QR and seed artwork rendering  
8. `a26fe744` docs(ticketing): record corrective checkpoint and build identity  

**Live services (health):**

| Surface | Bind | CWD | Build ID | Health commit stamp | Classification |
|---------|------|-----|----------|---------------------|----------------|
| Integration preview | `127.0.0.1:3000` | `…/celeventic-integration` | `audhE2iniLkyrJUs4KNfp` | `21a14c1a` (built into image; HEAD is later docs/fix commits) | **VERIFIED** healthy |
| Production app | `127.0.0.1:3001` | `…/celeventic-production` | `GeUDPVA1srqOZmr7GsAjB` | `998b84157e11` | **VERIFIED** healthy |

Evidence: `environment-snapshot.txt`, `listening-ports.txt`, `git-status-short.txt`, `outgoing-commits.txt`.

---

## 2. GitHub synchronization

| Check | Result | Classification |
|-------|--------|----------------|
| Remote repository identity | `git@github.com:AURAKU/CELEVENTIC.git` | **VERIFIED** |
| Fresh `git fetch` | **Permission denied (publickey)** via `~/.ssh/id_ed25519_github_celeventic` | **BLOCKED** |
| Exact remote HEAD (live) | Unknown until fetch authorized | **BLOCKED** |
| Local vs cached remote | Local `a26fe744…` ahead of cached `ff9a5e86…` by 8 commits | **PARTIAL** |
| Secret / credential scan | Paths listed; `.env` untracked mode `600`; payment keys **EMPTY** on integration | **VERIFIED** (scan executed; values not displayed) |
| `.env` in git history | No commits for `.env` | **VERIFIED** |
| Large files in working tree | Recovery bundles / creative ZIPs >50MB under `artifacts/` (untracked) | **VERIFIED** |
| Large blobs in outgoing commits | None >5MB detected in ahead-8 range | **VERIFIED** |
| Accidental DB files in git | Not pushed in this run; local `*.db` present on disk | **PARTIAL** — keep out of any future commit |
| GitHub Actions status | Cannot query remote while SSH blocked; local workflows present under `.github/workflows` | **BLOCKED** |

**Exposure report (no values):**

- Integration `.env` exists on disk, mode `600`, listed in `.gitignore` — **not** in git history.  
- Content-pattern hits include seed/test scripts and founder-audit artifacts (paths only in `secret-scan-paths.txt`). Treat shared test credentials in seed scripts as **review-before-push** risk.  
- Integration Paystack/Stripe keys: **EMPTY** (live payments not configured on integration).

**Safe synchronization procedure:** see evidence `SAFE-GITHUB-SYNC-PROCEDURE.txt`.  
**Authorization required before any push.** No force-push, history rewrite, or contaminated push performed.

---

## 3. Server migration inventory

Host measurements (evidence: `host-inventory.txt`, `memory.txt`, `disk.txt`, `postgres-redis-detail.txt`, `pg-redis-owners.txt`):

| Component | Observed | Status |
|-----------|----------|--------|
| Ubuntu | 24.04.5 LTS (noble) | **Completed** |
| CPU | 8 cores | **Completed** |
| RAM | 15 GiB total; ~11 GiB available at capture | **Completed** |
| Swap | 8 GiB file `/swapfile`; ~1.2 GiB used at capture | **Completed** |
| Disk `/` | 301G, 111G used, 178G avail (39%) | **Completed** |
| Node.js / npm | v24.23.0 / 11.21.3 | **Completed** |
| Git | 2.43.0 | **Completed** |
| PostgreSQL | Process listening `127.0.0.1:5432` (pid postgres); systemd unit **inactive** | **Partial** — service up but not via named systemd unit |
| SQLite | 3.45.1; app DBs on disk | **Completed** |
| Redis | `redis-server` on `127.0.0.1:6379`; systemd unit **inactive** | **Partial** |
| Nginx | active, 1.24.0 | **Completed** |
| Systemd app units | `celeventic.service` + `celeventic-worker.service` **active** (production) | **Completed** |
| Backup units | `celeventic-db-backup.service`, `celeventic-assets-backup.service` loaded, inactive (oneshot/timer pattern) | **Partial** — units exist; timer success not re-verified this run |
| Tailscale | Online (`100.122.79.46`) | **Completed** |
| SSH hardening | Root login no; password auth no; pubkey yes | **Completed** |
| Firewall (UFW) | Status not readable without interactive sudo this run | **Blocked** for re-verify |
| App storage | Separate integration vs production trees | **Completed** |
| Media / exports | Present under app trees; not newly provisioned | **Partial** |
| Scheduled jobs | Backup services present; cron inventory not exhaustively dumped | **Partial** |

**Unnecessary for this assignment:** OS upgrade, package installs, reboot, new public services — **not performed**.

---

## 4. Memory exhaustion (OOM) — root cause & controlled build

### Root cause — **VERIFIED**

Recurring build/lint OOM is caused by **concurrent memory pressure** on a 15 GiB host:

1. Two resident Next.js servers (~1.1–1.4 GiB RSS each): integration `:3000` + production `:3001`.  
2. Cursor / agent-host Node processes (~0.3–0.5 GiB+).  
3. Production worker (`video-jobs-worker`).  
4. Default `tsc` / webpack heap (~4 GiB) colliding with the above → process OOM (**exit 134**), even when kernel OOM killer log lines are quiet at capture time.

Evidence: `oom-evidence.txt`, `verify-summary.txt` (default `tsc` max RSS ~4.3 GiB, exit 134; controlled 8 GiB heap completed with type errors exit 2).

Memory pressure gate at capture: **pass** (`available≈11793 MiB`, `swap_used≈1249 MiB`) — `scripts/check-memory-pressure.sh`.

### Controlled integration build procedure — **IMPLEMENTED — VERIFICATION PENDING**

Added: `scripts/celeventic-controlled-integration-build.sh`

- Uses existing build lock + memory-pressure gate.  
- Pauses **only** integration `:3000` (refuses if cwd ≠ integration).  
- **Never** touches production `:3001`.  
- Defaults: `NEXT_BUILD_CPUS=1`, `NODE_OPTIONS=--max-old-space-size=8192`, isolated `NEXT_DIST_DIR`.  
- Documents that **skipped lint is not verification**.

Full production compile was **not** re-run in this acceptance window to avoid stacking another multi‑GiB build on the live dual-server host; historical creative build `audhE2iniLkyrJUs4KNfp` remains the live integration binary.

### Serialized verification results (this run)

| Step | Result | Peak RSS / notes | Classification |
|------|--------|------------------|----------------|
| `tsc` default heap | Exit **134** OOM | ~4.3 GiB | **VERIFIED** failure mode |
| `tsc` 8 GiB + `artifacts/typecheck.tsconfig.json` | Exit **2** — 123 TS errors, concentrated in MemoryBook Prisma client drift | ~5.3 GiB | **PARTIAL** |
| Targeted `next lint` | Exit **0** (warnings only in unrelated files) | ~0.48 GiB | **PARTIAL** (not full-tree lint) |
| Unit tests (atelier/catalog/preview-qr/icons) | **18/18 pass** | ~0.20 GiB | **VERIFIED** |
| Full `next build` | Not re-executed this window | — | **IMPLEMENTED — VERIFICATION PENDING** |
| Full ESLint tree | Not executed (would contend with dual next-servers) | — | **BLOCKED** until serialized window |
| Integration test suite (full) | Not executed this window | — | **IMPLEMENTED — VERIFICATION PENDING** |

---

## 5. Integration / production isolation

| Control | Evidence | Classification |
|---------|----------|----------------|
| Integration on `:3000`, production on `:3001` | Both `127.0.0.1` only | **VERIFIED** |
| Separate application directories | integration vs `celeventic-production` CWDs | **VERIFIED** |
| Independent SQLite DBs | integration `prisma/integration-test.db` (6.4M, mode 600); production `prisma/production.db` (19M, mode 600) | **VERIFIED** |
| CeleWallet PG (integration) | `postgresql://127.0.0.1/celewallet_integration` | **VERIFIED** (path/host only) |
| Redis namespace | integration `REDIS_URL` path `/1` | **VERIFIED** |
| Auth callbacks | integration `http://localhost`; production `https://` public host | **VERIFIED** (host redacted) |
| Live payment keys on integration | Stripe/Paystack **EMPTY** | **VERIFIED** |
| Background workers | Production worker active under production tree; no second integration worker asserted | **PARTIAL** |
| Public exposure of integration | Bound to loopback; Tailscale for admin access | **VERIFIED** bind; public Nginx routing to `:3000` **NOT** enabled by this assignment |
| Production unmodified | No production deploy, env edit, or process kill | **VERIFIED** |

Evidence: `isolation-evidence.txt`, `db-urls-sanitized.txt`.

---

## 6. Database readiness

| Topic | Finding | Classification |
|-------|---------|----------------|
| Primary app provider | Prisma `sqlite` via `DATABASE_URL` | **VERIFIED** |
| Migration history | 20 dated migrations under `prisma/migrations` (through `20261214180000_…`) | **VERIFIED** |
| Integration table count | **312** tables (`integration-test.db`) | **VERIFIED** |
| Production table count | **265** tables (`production.db`) | **VERIFIED** |
| Schema drift risk | Integration ahead of production table count; MemoryBook models referenced in code but missing from generated Prisma client used by typecheck | **PARTIAL** |
| PostgreSQL for main app | Not migrated; CeleWallet uses isolated PG DB name | **PARTIAL** |
| Financial concurrency on PG | Requires authorized isolated rehearsal | **BLOCKED** (no production migration; rehearsal not run this assignment) |
| Backup / restore | systemd backup units present; restore drill not executed | **PARTIAL** |
| Rollback limitations | SQLite file copies are the practical rollback; Prisma down-migrations not assumed safe | **VERIFIED** as limitation |

**No production DB migration. No DB reset. No destructive rehearsal.**

Evidence: `db-readiness.txt`, `integration-db-table-count.txt`, `production-db-table-count.txt`.

---

## 7. Security baseline

| Control | Result | Classification |
|---------|--------|----------------|
| SSH pubkey auth | Enabled | **VERIFIED** |
| Root login disabled | `PermitRootLogin no` | **VERIFIED** |
| Password login disabled | `PasswordAuthentication no` | **VERIFIED** |
| Private admin path | Tailscale online; app binds loopback | **VERIFIED** |
| `.env` permissions | mode `600` integration + production | **VERIFIED** |
| Firewall | UFW status not obtained without sudo | **BLOCKED** (re-verify with authorized sudo) |
| Rate limiting | Credentials login throttle present in codebase (historical commit); runtime proof deferred | **IMPLEMENTED — VERIFICATION PENDING** |
| Tenant / admin / audit | Not re-proven in Assignment 01 scope | **IMPLEMENTED — VERIFICATION PENDING** (Assignments 02–03) |
| Backup protection | Backup units exist; encryption/offsite not verified here | **PARTIAL** |

Evidence: `sshd-hardening.conf`, `host-inventory.txt`, `firewall-ufw.txt`.

---

## 8. Acceptance summary board

| Area | Classification |
|------|----------------|
| Authoritative workspace / branch / HEAD | **VERIFIED** |
| Creative checkpoint + build identity | **VERIFIED** |
| GitHub fresh sync | **BLOCKED** (SSH) |
| Secret scan (paths, no values) | **VERIFIED** |
| Host resource inventory | **VERIFIED** |
| Migration inventory | **PARTIAL** |
| OOM root cause | **VERIFIED** |
| Controlled build script | **IMPLEMENTED — VERIFICATION PENDING** |
| TypeScript validation | **PARTIAL** (heap OK with 8G; MemoryBook client errors) |
| ESLint (targeted) | **PARTIAL** |
| Unit tests (selected) | **VERIFIED** |
| Full production compile this window | **IMPLEMENTED — VERIFICATION PENDING** |
| Integration ↔ production isolation | **VERIFIED** |
| Live payments disabled on integration | **VERIFIED** |
| DB readiness (SQLite primary) | **PARTIAL** |
| PG financial concurrency rehearsal | **BLOCKED** |
| Security baseline (SSH/env) | **VERIFIED** |
| Firewall re-verify | **BLOCKED** |

---

## 9. Remaining blockers (founder action)

1. **Authorize GitHub SSH** for `AURAKU/CELEVENTIC` (register deploy key or grant access) → enable fresh fetch, Actions status, safe push of reviewed commits.  
2. **Do not push** until: dirty tree curated, artifacts/DB/`.env` excluded, secret scan re-run on staged set.  
3. **Schedule serialized build window**: pause integration `:3000` only → controlled build → full lint → restore preview.  
4. **Regenerate Prisma client / reconcile MemoryBook schema** so `tsc` exit 0 is achievable.  
5. **Authorize sudo** for UFW/firewall evidence if required for closure.  
6. **Isolated PostgreSQL financial concurrency** remains out of scope until an authorized test DB is confirmed (Assignments 02–03 may consume it).

---

## 10. Recommended corrective actions (non-destructive)

1. Adopt `scripts/celeventic-controlled-integration-build.sh` for all integration promotes.  
2. Never run `tsc` / `next build` / full lint concurrently with each other or with a second heavy Node job.  
3. Keep production `:3001` and `celeventic-worker.service` untouched during integration builds.  
4. After GitHub access restored: fetch → compare hashes → push only curated commits → confirm Actions on the pushed SHA.  
5. Track MemoryBook Prisma client drift as an engineering defect before claiming typecheck green.  
6. Proceed to Assignment 02 / 03 only after this environment picture is accepted; serialize heavy builds across those assignments.

---

## 11. Exact identities (copy block)

```
local_head=a26fe744ad8ae10421951cfb78e3fe5c9e74b367
cached_origin_integration_post_hetzner_migration=ff9a5e86d056ac60eb53b35a71c488b7276c32e4
integration_build_id=audhE2iniLkyrJUs4KNfp
production_build_id=GeUDPVA1srqOZmr7GsAjB
remote_fetch=BLOCKED_SSH_PERMISSION_DENIED
```

---

*End of Assignment 01 acceptance report. Assignments 02 and 03 were not started in this execution window, per founder sequencing.*
