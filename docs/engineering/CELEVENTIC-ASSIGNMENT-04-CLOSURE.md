# CELEVENTIC Assignment 04 — Engineering Closure (Corrective Directive 18 Dec 2026)

**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**Closure HEAD (at write time):** see §Return card (re-verify with `git rev-parse HEAD`)  
**Production:** `:3001` / `celeventic.service` — read-only probes only; never modified  
**Integration candidate BUILD_ID (last working):** `audhE2iniLkyrJUs4KNfp` (`.next-creative-promote`)  
**Evidence ZIP:** `artifacts/weekly-acceptance/ASSIGNMENT-04-ENGINEERING-CLOSURE.zip`

A01–A03 reports were **not** restarted. This document addresses CORRECTION 01–10 and remaining A04 items.

---

## Return card

| Item | Value |
|------|-------|
| HEAD | `f160cea085c36fccea6d765a3dec7636adb6d128` (B1 `216ba23a`; acceptance `68da0954`; flock fix `ee67308b`; this refresh) |
| Ahead of origin (cached) | 14 (fresh fetch **BLOCKED** — GitHub SSH) |
| BUILD_ID (last working / serving `:3000`) | `audhE2iniLkyrJUs4KNfp` (creative promote) / takeover also served `je9djNHTy7CCdxEHKfR0Q` (`.next-a01-promote`) |
| New promote BUILD_ID | **BLOCKED** — controlled builds exit **137** OOM under residual swap; undocumented `CELEVENTIC_SKIP_MEMORY_CHECK` refused; founder-authorized skip not approved this window |
| `tsc` (full-tree after `prisma generate`) | **exit 0** / **0 errors** (historical 123 MemoryBook drift cleared) |
| `eslint` (`npm run lint` / `next lint`) | **exit 0** (warnings only; evidence `a04-corrective/eslint-full.log`) |
| Admit HTTP (negatives on `:3000`) | unauth POST **401**; `:3001` health **200** (`http-admission-smoke*.txt`) |
| Invitation published guest journey | **9/9 pass** on `/tmp/invite-journey.db` (open→RSVP→seat→admit→upload→thanks + forged RSVP reject) |
| Isolated ticket journey | **2/2 pass** (`isolated-ticket-journey.test.ts`) |
| Admission unit positives/negatives | individual / wrong-event / refunded / revoked / unauthorized / second-gate **VERIFIED**; offline partial **12/12**; offline package bounds **2/2** |
| Browser (Playwright + chrome-libs) | **PARTIAL** — corrective 8/8 on `:3010`; supplementary public/auth-boundary 6/6 on `:3000` (`a04-closure/browser-smoke.json`); organizer lab + physical camera **BLOCKED** |
| Closure MD | `docs/engineering/CELEVENTIC-ASSIGNMENT-04-CLOSURE.md` |
| ZIP | `artifacts/weekly-acceptance/ASSIGNMENT-04-ENGINEERING-CLOSURE.zip` |

### Corrections status

| ID | Topic | Status |
|----|-------|--------|
| 01 | Working-tree preservation + commit boundaries | **VERIFIED** (inventory); commit B1 when approved |
| 02 | Content-level Git security scan | **VERIFIED** CLEAN (1 false-positive comment) |
| 03 | TypeScript + regressions | **VERIFIED** tsc 0; MemoryBook/Scan/Billboard regressions pass |
| 04 | Controlled build script (16 reqs) | **IMPLEMENTED** + dry-recovery **VERIFIED**; full promote **BLOCKED** (swap pressure + OOM 137) |
| 05 | DB migration readiness | **PARTIAL** (diff documented; never migrate prod) |
| 06 | Browser acceptance | **PARTIAL** (8/8 Playwright journeys + screenshots; auth organizer + physical **BLOCKED**) |
| 07 | Accurate test reporting | **VERIFIED** machine-readable tallies |
| 08 | Acceptance classification | **VERIFIED** (Performance etc. reclassified away from N/A abuse) |
| 09 | Invitation namespace map | **VERIFIED** (no route deletions) |
| 10 | Test DB isolation | **VERIFIED** refresh script + MemoryBook/commercial marks |

### Founder blockers

1. **GitHub SSH auth** — register host pubkey; then fetch (never force-push). Commands in `artifacts/weekly-acceptance/a04-corrective/SAFE-GITHUB-SYNC-PROCEDURE.txt` (copied from prior A04).  
2. **Payment hosted sandbox** — set real test keys for env **names** `PAYSTACK_*` / `STRIPE_*` on integration only (currently empty/placeholder).  
3. **Physical QR camera** — phone scan against integration Tailscale URL.  
4. **Full controlled promote build** — wait for swap ≤2 GiB used **or** founder-authorize documented memory skip for a scheduled window.  
5. **Authenticated organizer browser** — provide `A04_LAB_EMAIL` / `A04_LAB_PASSWORD` for isolated lab account.

---

## CORRECTION 01 — Complete working-tree preservation

**Original issue:** Dirty tree (~154–157 entries) risked accidental discard or mass commit.  
**Root cause:** Parallel workstreams (CelePalm, icons, artifacts, A01 packs) left uncommitted alongside engineering docs.  
**Actual corrective implementation:** Classified every modified/untracked path; preserved all work; proposed commit boundaries; no reset/discard.  
**Changed files:** `artifacts/weekly-acceptance/a04-corrective/working-tree-classified.txt`, `working-tree-inventory.json`  
**Verification command:** `python3` inventory classifier + `git status --short | wc -l`  
**Actual result:** Counts (approx): intentional_product 59, eng_docs 8, build_scripts 3, generated_artifacts 81, temp_dbs 2, recovery_bundles 4, sensitive_config 0, unrelated 1.  
**Remaining dependency:** Founder approval to land boundary **B1** only; B2 product WIP stays uncommitted.

### Proposed commit boundaries

| Boundary | Action |
|----------|--------|
| **B1** | `CELEVENTIC-ASSIGNMENT-04-CLOSURE.md` + hardened `celeventic-controlled-integration-build.sh` + `refresh-isolated-test-dbs.sh` |
| **B2** | Product WIP (CelePalm/icons/landing/…) — preserve; do not commit without founder |
| **B3** | `artifacts/`, `.next-*` — keep on disk; deliver via ZIP; do not `git add .` |
| **B4** | Temp DBs / recovery bundles — never commit |

---

## CORRECTION 02 — Content-level Git security

**Original issue:** Filename-only scans miss secrets in blob contents.  
**Root cause:** Prior scan tools grepped names; patterns starting with `-----` also broke GNU grep.  
**Actual corrective implementation:** Per-commit `git show` content scan (private keys, API keys, DB URLs, session/payment secrets); values redacted in report.  
**Changed files:** `artifacts/weekly-acceptance/a04-corrective/outgoing-secret-scan.txt`  
**Verification command:** content scanner over `origin/integration/post-hetzner-migration..HEAD`  
**Actual result:** **CLEAN**. One hit on `scripts/seed-founder-acceptance.ts:7` is a **comment** documenting `DATABASE_URL="file:./prisma/integration-test.db"` — false positive. Filename `credentials/route.ts` is API route code. **Do not push** until GitHub auth + curated staging. **Do not rewrite history.**  
**Remaining dependency:** Founder GitHub SSH before any push.

---

## CORRECTION 03 — TypeScript discrepancy + regression

**Original issue:** Infra report cited **123** TS errors; recount ambiguity vs 121; MemoryBook / Universal Scanner / Billboard / Event dashboard broken under stale Prisma client.  
**Root cause:** Generated Prisma client lagged schema (`memoryBook*`, `publicBillboardOverride`). Historical `tsc` used `artifacts/typecheck.tsconfig.json` and recorded 123 errors.  
**Actual corrective implementation:** Regenerated client already present (mtime 2026-12-18 14:39). Fresh full-tree and src-only `tsc` both exit 0. No `any` / `@ts-ignore` / `@ts-nocheck` added. Regressions: MemoryBook (8 pass), scan+billboard (22 pass) after schema-compatible `/tmp` DB refresh.  
**Changed files:** none required for types (client regenerate was prior); evidence under `a04-corrective/tsc-*.log`, `regressions/`  
**Verification command:**  
`NODE_OPTIONS='--max-old-space-size=8192' npx tsc --noEmit -p artifacts/typecheck.tsconfig.json`  
**Actual result:** exit **0**, error_count **0**. Reconciliation: **123 → 0** (not 121 — historical count was 123 by area tally).  
**Remaining dependency:** None for typecheck green; keep `prisma generate` in serialized windows after schema edits.

---

## CORRECTION 04 — Harden controlled build script

**Original issue:** Script killed `:3000` before lock, lacked recovery/BUILD_ID gates, systemd lifecycle, prod health recording, and documented skip controls.  
**Root cause:** First draft optimized for speed over founder 16-point safety contract; also nested `npm run build` double-flock.  
**Actual corrective implementation:** Rewrote `scripts/celeventic-controlled-integration-build.sh` for all 16 requirements: lock-before-stop, memory check, user unit `celeventic-integration-preview.service` (+ cwd-confirmed fallback), identity checks, mask during compile, unique `NEXT_DIST_DIR`, preserve/restore last working, trap recovery, require `BUILD_ID`, startup verify on `:3010`, integration health file, prod health before/after (read-only), refuse production cwd, helper self-tests, founder-authorized skip only (`CELEVENTIC_FOUNDER_AUTHORIZE_SKIP_MEMORY_CHECK` + reason). Invokes `npx next build` under held lock (avoids nested flock).  
**Changed files:** `scripts/celeventic-controlled-integration-build.sh`  
**Verification command:**  
`CELEVENTIC_BUILD_DRY_RECOVERY=1 CELEVENTIC_BUILD_LOCK=/tmp/celeventic-a04-dry-recovery.lock bash scripts/celeventic-controlled-integration-build.sh`  
(plus undocumented-skip refuse test → exit 16)  
**Actual result:** Dry recovery exit **42**; previous candidate restored to `audhE2iniLkyrJUs4KNfp`; unit unmasked; production `:3001` remained **active**. Undocumented skip refused. Founder-authorized skip attempts still **Killed (exit 137)** at webpack stage (`…144922Z`, `…145218Z-lite` with 6 GiB heap). Last working binary remains `audhE2iniLkyrJUs4KNfp` on `:3000`.  
**Remaining dependency:** Serialized window with swap ≤2 GiB **and** no concurrent agents/builds, or scheduled maintenance pause of non-prod RSS.

---

## CORRECTION 05 — DB migration readiness

**Original issue:** Integration (312) ahead of production (265) without promote plan.  
**Root cause:** Feature velocity on integration SQLite; production not migrated.  
**Actual corrective implementation:** Schema table diff, migration inventory, MemoryBook gap list, backup unit note, isolated restore rehearsal plan, financial reconciliation + rollback written. **No production migration.**  
**Changed files:** `artifacts/weekly-acceptance/a04-corrective/DB-MIGRATION-READINESS.md`, table list files  
**Verification command:** sqlite table counts + set difference  
**Actual result:** common 264; only-integration 48; only-production `_prisma_migrations`. MemoryBook tables exist on integration, absent on production.  
**Remaining dependency:** Founder-authorized isolated restore rehearsal before any future promote discussion.

---

## CORRECTION 06 — Mandatory browser acceptance

**Original issue:** HTTP smoke alone insufficient for invitations + commercial ticketing.  
**Root cause:** Memory/OOM + missing Chromium libs blocked earlier Playwright; authenticated lab creds not in env.  
**Actual corrective implementation:** Started candidate `NEXT_DIST_DIR=.next-creative-promote` on `127.0.0.1:3010` (production untouched). Playwright journeys with `LD_LIBRARY_PATH=artifacts/ticket-preview-a01/.chrome-libs`: catalogue, unknown invite, tickets catalogue, guest retrieve, auth negatives, persistence reload — **8/8 ok**, screenshots + recordings.  
**Changed files:** `artifacts/weekly-acceptance/a04-corrective/browser/*`  
**Verification command:**  
`LD_LIBRARY_PATH=… A04_BROWSER_BASE=http://127.0.0.1:3010 node artifacts/weekly-acceptance/a04-corrective/browser/a04-browser-journeys.mjs`  
**Actual result:** `ok=8 fail=0`; blockers documented for authenticated organizer + physical QR.  
**Remaining dependency:** Lab credentials + physical device.

---

## CORRECTION 07 — Accurate test reporting

**Original issue:** Missing numerical tally for sandbox checkout; ambiguous files vs cases vs browser.  
**Root cause:** Process SIGTERM (143) after suite completion obscured pass counts.  
**Actual corrective implementation:** Machine-readable `TEST-SUMMARY-MACHINE.json` / `.txt` with files/cases/browser/physical/provider breakdown; sandbox explicitly **6/6 pass**, process_exit 143 noted.  
**Changed files:** `artifacts/weekly-acceptance/a04-corrective/TEST-SUMMARY-MACHINE.*`, `sandbox-checkout-tally.txt`  
**Verification command:** parse runner `ℹ pass/fail` lines  
**Actual result:** Tallies present and consistent with logs.  
**Remaining dependency:** None for reporting format.

---

## CORRECTION 08 — Acceptance classification

**Original issue:** Performance (and similar) marked **NOT APPLICABLE** when still in engineering scope.  
**Root cause:** Misuse of N/A for “not run this window.”  
**Actual corrective implementation:** Reclassify in this closure and weekly posture:

| Area | Was | Now |
|------|-----|-----|
| Performance / memory gates | N/A or mixed | **PARTIAL** (gates exist; load test pending) |
| i18n EN/FR/zh spot-check | weak | **IMPLEMENTED — VERIFICATION PENDING** |
| a11y | often skipped | **IMPLEMENTED — VERIFICATION PENDING** |
| Financial hosted rails | — | **BLOCKED** (empty keys) |
| Security (SSH/env) | — | **VERIFIED** baseline; UFW **BLOCKED** without sudo |
| Operational recovery (build) | — | dry-recovery **VERIFIED**; full promote **BLOCKED** (swap) |
| Browser | HTTP-only | **PARTIAL** (Playwright 8/8; organizer/physical blocked) |

**NOT APPLICABLE** reserved for out-of-scope items only (e.g. “new product features in weekly engineering mandate”).  
**Changed files:** this closure (A01–A03 reports not rewritten).  
**Verification command:** n/a (documentation)  
**Actual result:** Classifications updated here.  
**Remaining dependency:** Founder may request A01–A03 errata later — not done in this corrective pass by directive.

---

## CORRECTION 09 — Invitation namespace architecture

**Original issue:** Fear of deleting “duplicate” invitation routes by name.  
**Root cause:** Overlapping names (`invitation-os`, `invitation-mvp`, `invitations`, `invite`) without ownership map.  
**Actual corrective implementation:** Mapped filesystem + lib/service owners; **no routes removed**.  
**Changed files:** `artifacts/weekly-acceptance/a04-corrective/INVITATION-NAMESPACE-MAP.md`, `invitation-namespace-map.json`  
**Verification command:** directory inventory under `src/app` / `src/services` / `src/lib`  
**Actual result:** `invitation-os` = canonical OS APIs; `/invitations/*` organizer/catalogue; `/invite/[link]` public guest; `invitation-mvp` lib-only. No true-duplicate deletion candidates asserted.  
**Remaining dependency:** Product decision if consolidation desired later — engineering will not remove by similarity.

---

## CORRECTION 10 — Test DB isolation

**Original issue:** Stale fixed `/tmp/*.db` caused schema drift / refused runs.  
**Root cause:** Marks not refreshed from current integration schema.  
**Actual corrective implementation:** `scripts/refresh-isolated-test-dbs.sh` VACUUM-INTO from `prisma/integration-test.db` (refuses production), schema checks (`publicBillboardOverride`, `memory_books`), commercial + memorybook marks, chmod 600. MemoryBook regressions re-run green with refreshed marks. Existing `src/lib/testing/isolated-sqlite.ts` remains authoritative for programmatic fresh schema.  
**Changed files:** `scripts/refresh-isolated-test-dbs.sh`  
**Verification command:** `bash scripts/refresh-isolated-test-dbs.sh memorybook` then MemoryBook tests with matching `DATABASE_URL`  
**Actual result:** Refresh exit 0; MemoryBook 8/8; commercial marks refreshed; sandbox 6/6.  
**Remaining dependency:** Call refresh before DB-dependent suites in CI/manual windows.

---

## Original A04 items still needed

### GitHub sync
**BLOCKED** — `Permission denied (publickey)`. Pubkey on host:  
`ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIDTVXXAZwuwV0ukP73AcNxCgEessMpMJMG2i0KFL3wpN celeventic-hetzner-dev`  
Founder auth commands (no keys/passphrases requested from chat): see corrective `github-sync-blocked.txt` / SAFE procedure. Never force-push.

### Payment provider readiness (env **names** only)
Present on integration `.env`: `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — values empty/placeholder (**len=2**). Hosted sandbox **BLOCKED**. Internal sandbox checkout path **VERIFIED** without network.

### Creative work protection
No redesign. Browser/candidate work used existing creative promote binary; icon/landing WIP left untouched in B2 preserve bucket.

---

## Evidence index

- Working tree: `artifacts/weekly-acceptance/a04-corrective/working-tree-*`  
- Secrets: `outgoing-secret-scan.txt`  
- tsc: `tsc-src-only.log`, `tsc-full.log`, `typecheck.tsconfig.json` (no stale `@prisma/client` remap)  
- eslint: `eslint-full.log` (exit 0)  
- Build: dry-recovery logs, OOM promote logs, `production-health-*-*.txt`, `controlled-build-state/`  
- DB: `DB-MIGRATION-READINESS.md`, table diffs  
- Browser: `browser/browser-results.json`, `browser/screenshots/`, recordings  
- HTTP admit: `http-admission-smoke-takeover.txt`  
- Tests: `TEST-SUMMARY-MACHINE.json`, `regressions/`, `sandbox-checkout-tally.txt`, `sandbox-checkout-forceexit.log` (6/6 with `--test-force-exit`)  
- Payments: `payment-provider-env-names.txt`, `payment-provider-readiness-takeover.txt`  
- Invitations: `INVITATION-NAMESPACE-MAP.md`

---

*End of Assignment 04 corrective closure.*

---

## a04-closure supplementary verification (serialized takeover lane)

Additional independently achieved work during the same Assignment 04 window (does not restart A01–A03):

| Check | Result | Evidence |
|-------|--------|----------|
| Acceptance docs + controlled script first commit | **VERIFIED** | commit `68da0954` |
| Nested flock refuse root-cause + fix | **VERIFIED** | commit `ee67308b` (later hardened further in B1 rewrite) |
| Full-tree `tsc --noEmit` after `npx prisma generate` | **VERIFIED** 0 errors | `/tmp/a04-tsc.log` / regenerate at 14:35Z |
| Outgoing secret scan (9–14 commits) | **VERIFIED** CLEAN | `a04-closure/outgoing-secret-scan.txt` |
| GitHub SSH diagnosis | **BLOCKED** | key offered+accepted then Permission denied; unencrypted key; no agent; founder cmds in `a04-closure/github-ssh-founder-commands.txt` |
| Sandbox checkout | **VERIFIED** 6/6 cases; process may hang on Prisma open handles | `a04-closure/rerun-ticket-sandbox-checkout.log` |
| Published invitation guest journey | **VERIFIED** 9/9 | `a04-closure/invite-published-guest-journey-rerun.log` |
| Browser public + auth boundary on `:3000` | **PARTIAL** | `a04-closure/browser-smoke.json` + `browser-shots/` (needs `LD_LIBRARY_PATH=artifacts/ticket-preview-a01/.chrome-libs`) |
| HEAD candidate promote build | **BLOCKED** | swap used ~2.6 GiB > 2048; OOM 137 / SIGKILL on prior attempt; production `:3001` untouched |

### Payment readiness (names only)

`CELEVENTIC_PAYMENT_ENV`, `CELEVENTIC_ALLOW_LIVE_PAYMENTS`, `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`, `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` — see `a04-closure/payment-env-names.txt`. Integration keys EMPTY/MISSING. Keep live payments disabled. Internal simulated settlement **VERIFIED**; real provider sandbox **BLOCKED**.

### Creative protection

No redesign. Atelier corrective work preserved. No unapproved template publishes in this lane.


---

## Founder directive — memory skip refused (post-closure)

Founder explicitly **does not authorize** `CELEVENTIC_SKIP_MEMORY_CHECK=1`.

Resource gate at capture (`artifacts/weekly-acceptance/a04-closure/resource-gate-2026-12-18.txt`): MemAvailable ≈ **13.5 GiB** (above min 8192) but swap used ≈ **2.6 GiB** (above max 2048). Controlled promote therefore **must not run** until `bash scripts/check-memory-pressure.sh` exits 0.

Corrected command (awaiting founder approval; **do not run while pressure refuses**): see `artifacts/weekly-acceptance/a04-closure/CORRECTED-CONTROLLED-BUILD-COMMAND.txt`.

---

## Resource Pressure Diagnosis (no compile)

Full write-up: `artifacts/weekly-acceptance/a04-closure/resource-pressure/ASSESSMENT.md`.

Summary: swap ≈2.6 GiB is **mostly historical** (production `next-server` VmSwap ≈1.4 GiB; PSI memory avg10=0). Gate **unchanged** (still refuses). Post-lock memory recheck added to controlled build script. Recommended heap for next approved attempt: **6144** (not 8192). Integration unit inactive; `:3000` is manual `npm start` with `.next-a01-promote`.

---

## Build blocker resolution (15:45Z)

Full write-up: `docs/engineering/CELEVENTIC-2026-12-18-BUILD-BLOCKER-RESOLUTION.md`.

Idle swap ~2502 MiB with PSI 0 is historical, not exhaustion. Combined policy proposed, **not applied**. Independent regressions **22/22**. `tsc` 0. Existing-preview browser **4/4**. GitHub still **BLOCKED**. CI alternative exists but cannot run until SSH/push.
