# Phase 10.2G — Storage Cleanup Results & Cursor DB Investigation

**Date:** 2026-12-05  
**Branch:** `feature/celeventic-unified-ecosystem`  
**HEAD at report time:** see Git after commit  
**Implementation gate:** `8c7fe139`

---

## Checks performed (before destructive reclaim)

| # | Check | Result |
|---|---|---|
| 1 | BigInt fix committed | **YES** — in `src/app/api/admin/celewallet/route.ts` since `f54f3abd`; working tree clean |
| 2 | Acceptance evidence Git-tracked | **YES** — 13 paths under `docs/acceptance-evidence/phase10_2/` tracked; no untracked evidence |
| 3 | `.next-gate` unique evidence | **NONE** — only regenerable build outputs (e.g. `icon.png`); unique PNGs/JSON/MD live in `docs/acceptance-evidence/` |
| 4 | Process using `.next-gate` | **NONE** — port 3102 not listening; no `.next-gate` consumers |
| 5 | Remove `.next-gate` | **DONE** |
| 6 | Disposable caches cleared | **DONE** (scoped; see below) |
| 7 | Disk before / after | **4.6 GiB → 7.1 GiB** available (~**+2.53 GiB**) |
| 8 | Cursor DB investigation | **Read-only** — not modified/deleted |

---

## Storage measurements

| Moment | Available | Capacity used |
|---|---|---|
| Before cleanup | **4.6 GiB** | 98% |
| After cleanup | **7.1 GiB** | 97% |
| Recovered | **~2.53 GiB** | |

**Target 30–50 GiB:** **NOT MET** — remaining blocker is Cursor `state.vscdb` (~102 GiB).

---

## What was removed (regenerable / disposable only)

- `.next-gate/` (~2.0 GiB isolated Next build)
- `apps/celeyou-connect/{desktop,agent}/node_modules` (regenerable deps)
- `npm` cache, `.next/cache`, `node_modules/.cache`, `tsconfig.tsbuildinfo`
- Homebrew `downloads` cache
- Cursor **CachedData / Cache / GPUCache** contents (electron caches)
- Cursor **logs** older than 7 days

## What was preserved (mandatory)

- All source + Git history
- Credentials / env files
- Application & PostgreSQL sandbox databases
- Conversation history / Cursor `state.vscdb` / `conversation-search.db`
- `docs/acceptance-evidence/phase10_2/**`
- Playwright browsers (`~/Library/Caches/ms-playwright`)
- CeleYou Connect workstation credentials (not deleted)

---

## Cursor database investigation (read-only; no modification)

| Fact | Measurement |
|---|---|
| Path | `~/Library/Application Support/Cursor/User/globalStorage/state.vscdb` |
| File size | **~102 GiB** |
| Page size | 4096 |
| Page count | ~26.7M |
| Freelist pages | ~349 (negligible — not mostly empty free pages) |
| `cursorDiskKV` rows | **~6.66 million** |
| `ItemTable` rows | 783 (small) |

**Conclusion:** Growth is dominated by **`cursorDiskKV` agent/composer persistence**, not by reclaimable SQLite freelist bloat alone. A simple “empty freelist” story does not explain 102 GiB.

### Sustainable solutions (operator / Cursor product — agent must NOT execute)

These options are **recommended for human/operator or Cursor Support**, without this agent modifying the DB:

1. **Official Cursor chat/agent storage controls**  
   Use in-product history retention / clear composer history if Cursor exposes it in Settings. Prefer official UI over manual SQLite edits.

2. **Offline archive then prune (operator-led)**  
   - Fully quit Cursor.  
   - **Copy** `state.vscdb` (+ `-wal`/`-shm` if present) to an external drive as cold backup.  
   - Ask Cursor Support for a supported compaction/reset procedure.  
   - Only then consider a supported reset — **not** ad-hoc `DELETE` without backup.

3. **Supported VACUUM after official prune**  
   If Cursor provides a prune that deletes obsolete `cursorDiskKV` keys, a subsequent `VACUUM` (with Cursor quit) can reclaim file size. Performing VACUUM without an official prune does not help when freelist ≈ 0.

4. **Do not** run unattended `DELETE FROM cursorDiskKV` from this agent — risks destroying conversation/agent state contrary to directive.

5. **Workstation hygiene**  
   Keep large builds on external disk; avoid concurrent multi-`next build` on 8 GB RAM; remove regenerable `.next*` after acceptance (done for `.next-gate`).

6. **Separate project data from IDE state**  
   Continue storing acceptance evidence in Git (`docs/acceptance-evidence/`) so IDE DB size never gates evidence retention.

---

## Remaining Phase 10.2G status

| Item | Status |
|---|---|
| G1 storage reclaim (project regenerables) | COMPLETE — VERIFIED (~+2.5 GiB) |
| 30–50 GiB working free | **BLOCKED** (Cursor DB) |
| G2 full ecosystem regression | **BLOCKED** until ≥30 GiB free |
| G3 login stall fix | IMPLEMENTED — TESTING PENDING |
| G4 multi-viewport / VoiceOver | PENDING / NOT STARTED |
| G5 financial re-verify | COMPLETE — VERIFIED (prior 10.2G commit) |
| Phase 10.3 | NOT STARTED |

**Production readiness:** still NOT READY.  
**No deploy / no main merge / no live money.**
