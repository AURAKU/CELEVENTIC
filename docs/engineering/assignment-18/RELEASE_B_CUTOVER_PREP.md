# Assignment 18 — Release B final cutover preparation

**Captured:** 2026-12-23T17:10Z  
**Administrator P0:** **CLOSED — ACCEPTED** (founder: recovery succeeded; www administrator login working)  
**Gate B:** **CLOSED** until written authorization of this exact triad **and** these procedure checksums  
**Production execution:** **NOT authorized**  
**Release B artifact:** frozen — **not rebuilt**

CI success is not production deployment. Isolated migrate success is not live matching.

---

## 1. Frozen candidate triad (unchanged)

| Field | Value | Status |
|---|---|---|
| Commit | `e2518b707a5d7a5acca06dbabd20c445c9ee59f4` | **VERIFIED** |
| BUILD_ID | `2zVi4Pdq32YKYfmRt_cjr` | **VERIFIED** |
| Artifact | `/home/celeadmin/celeventic-release-artifacts/release-b-e2518b70/integration-e2518b707a5d-2zVi4Pdq32YKYfmRt_cjr.tar.gz` | **VERIFIED** |
| Artifact SHA-256 | `f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8` | **VERIFIED** 17:10Z |
| CI | [`51361512295`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51361512295) success | **VERIFIED** (not re-run) |
| GitHub `release/a18-unified-candidate` tip | `ca76f522` (docs pin after freeze) | **Excluded** from deploy — ancestor check: `e2518b70` **is** ancestor |

Pinned SQL (not inside the tarball; schema-only pack):

| Field | Value |
|---|---|
| Path | `/home/celeadmin/celeventic-release-artifacts/release-b-e2518b70/prisma-migrations` |
| Source | `git archive e2518b70 prisma/migrations` |
| Content SHA-256 | `a2c376622dbc47d37b6a5d4db576994c63ff394f81a6d3581cdbaee300f2ebc9` |

The Next.js tarball does **not** contain `prisma/migrations`. Cutover copies this pinned tree into the extracted runtime before `migrate deploy`. That is a procedure pin, not an artifact rebuild.

### Surfaces (17:10Z)

| Surface | Identity | Status |
|---|---|---|
| www / `:3001` | `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_` | **VERIFIED** Gate A still live; PID `3917000` |
| Preview `:3000` | `c1e88f98` / `nJPaPoDUN1DI9keYa-RsZ` | **VERIFIED** untouched; PID `3312795` |
| Live schema | **42**, **22** users | **VERIFIED** |
| `FORCE_RESET_ADMIN_PASSWORD` | `false` (prod + overlay) | **VERIFIED** |

---

## 2. Administrator recovery — closed

Founder confirmation: authorized recovery succeeded; administrator login on www.celeventic.com works.

| Evidence (no secrets) | Result |
|---|---|
| `SUPER_ADMIN` `cmrhu1d9g0000lan2wpp6n6cp` | role/status unchanged `ACTIVE` |
| `sessionInvalidatedAt` | set, integer ms |
| Recovery audit `p0_admin_password_recovery` | **1** row |
| Admin DB sessions | **0** |
| Other customer password hashes vs 16:00Z hourly | **unchanged** (21 of 21) |
| User-id SHA-256 | `838aa027f588072f991ebc28bb88e8627cfbd83ffa69a82fff51c71e8f40247b` **unchanged** |

Do **not** repeat administrator diagnostics. Do **not** redeploy Gate A.

---

## 3. Refreshed password-hash baseline

| Baseline | SHA-256 |
|---|---|
| Pre-recovery (16:00Z hourly) | `1d7ca937567ffd2fb544ab29c2738e09f62c857354e74eb97cd86c1a9844f09b` |
| **Post-recovery (authoritative)** | `f01519512a869c276dc6765bf456773525542b6b20cc9adf30b9364b10650ff9` |

Gate B freeze captures the live identity at cutover time. After migrate it must still equal the freeze (now expected to be the post-recovery SHA). Customer hashes must not move.

---

## 4. Fresh production backup + isolated 42→61

| Item | Value |
|---|---|
| Lab copy | `/tmp/a18-final-preflight-20261223T171047Z/production-fresh.db` |
| Durable | `/var/backups/celeventic/database/production-a18-preflight-20261223T171047Z.db` |
| File SHA-256 | `3a73d150f363cba807085876b1c2e24252af771a453df5cf9f0646e6e3a59998` |
| `integrity_check` | **ok** |
| Isolated migrate | **42→61** on copy using frozen artifact Prisma + pinned migrations |
| Post-migrate users / hash / user-id | 22 / `f0151951…` / `838aa027…` **held** |
| Payments / wallets | 36 / 10; sums **8727 / 2700** **held** |
| Events / guests / invitations | 11 / 648 / 631 **held** |
| Tables / `memory_books` | 326 / present |
| `foreign_key_check` | 0 |
| Live `production.db` | **not migrated** |

Hourly copies remain supporting files. At go-live the cutover freeze backup (writers stopped) is authoritative.

---

## 5. Customer password recovery

**Shortest owner-verified procedure (after mail works):**

1. Account owner opens `https://www.celeventic.com/auth/forgot-password`.
2. Enters the email on **that** account (not a staff inbox).
3. Opens that mailbox; uses the one-hour `/auth/reset-password?token=…` link.
4. Sets a new password, at least 8 characters and at most **72 UTF-8 bytes**.

**Live Gate A verification (17:10Z):**

| Probe | Result |
|---|---|
| Invalid JSON / invalid email | **400** |
| Well-formed unknown email | **503** `Password recovery is temporarily unavailable` (high-risk rate limit **fail-closed** without Redis in the Gate A process) |
| `RESEND_API_KEY` | **absent** in production `.env` and overlay |
| `api_settings` RESEND | enabled=0, no stored secret |
| Actual reset email delivery | **NOT VERIFIED** — no live Resend |

After Gate B, overlay `REDIS_URL=redis://127.0.0.1:6379` is expected to clear the 503. **Transactional mail still stays disabled** until an authorized admin stores Resend credentials. Unconfigured providers remain disabled. Do not present forgot-password as live mail until Resend is connected and a real owner mailbox is confirmed.

---

## 6. Assignment 12B — blockers vs safely disabled

### Remaining **authorization** blocker

Written `CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B=1` for this triad **and** the checksums in §8.

### Not a silent waiver — stay **disabled / not claimed complete**

| ID | Status | Cutover treatment |
|---|---|---|
| D12B-01 config engine | **NOT IMPLEMENTED** | Do not advertise. Limited-release only. |
| D12B-02 untyped admin settings | PARTIAL | Keep current stores |
| D12B-03 `isServiceEnabled` fail-open | PARTIAL | Unchanged |
| D12B-04 invitation flag audit/cache | PARTIAL | Unchanged |
| D12B-05 distinct admin roles | **NOT IMPLEMENTED** | Unchanged |
| D12B-06 control census | PARTIAL | Unchanged |
| D12B-07 OpenAPI | PARTIAL | Unchanged |
| D12B-10 mutation audit | PARTIAL | Unchanged |
| D12B-08/09/11 preview/live-money/devices | BLOCKED / gated | Live money, CelePalm match, physical devices **off** |
| Live Paystack | enabled row, **no secret** | **Not live money** |
| Google OAuth / Resend / SMS / WhatsApp / OpenAI / Redis admin URL | missing or disabled | Stay disabled |
| CeleMe calls | overlay `CELEME_CALLS_ENABLED=false` | Off |

Commercial 12B completion remains **NOT COMPLETE**. That does **not** require a new assignment. It does require this limited-release honesty if Gate B proceeds.

---

## 7. Coverage vs Cursor / localhost / GitHub

**Included in this deploy:** frozen `e2518b70` / `2zVi4Pdq32YKYfmRt_cjr` tarball + pinned `prisma-migrations` from that commit.

**On GitHub after freeze (docs only; not in the Next.js tarball):**

- `ca76f522` (candidate) / `7e208a99` (integration) — docs pin of cutover scripts  

**Parallel integration SHAs (same product trees already inside `e2518b70`):**

- `78d0f921` is the integration twin of frozen `e2518b70` (`FORCE_RESET` refuse). **In the tarball.**  
- `5cbb9bc3` is the integration twin of candidate `1b3cf3b5` (disable is authoritative). **In the tarball.**  

**Local unpublished / excluded (do not merge into this cutover; would be a NEW candidate):**

- Dirty integration tree (~500+ porcelain): Integrations hub Redis/Resend/i18n refinements, icon WIP, untracked recovery executables  
- M4 `a018c2d1` — still unpublished; not on this host  
- Preview `:3000` `c1e88f98` — not www  
- Founder-review icons  

---

## 8. Checksum-pinned scripts

| File | SHA-256 |
|---|---|
| `gate-b-cutover.sh` | `f3b5ed170e16104a68fe500e5034bcee682bdc15c7a71a05e2088c1bfcbd4854` |
| `gate-b-rollback.sh` | `23997cf6ff50e97fd9d82a74cbdd0c6821a23d0188dc4fabb62e167e06eebb14` |
| `gate-b-lib.sh` | `2b64c3d695076d840f67b2e0525739958c912b26a2a11b69fb9f43eafdcca370` |
| prisma-migrations content | `a2c376622dbc47d37b6a5d4db576994c63ff394f81a6d3581cdbaee300f2ebc9` |

Unauthorized cutover invocation **refuses** exit 2. This preparation did **not** freeze, migrate, or deploy.

Overlay `/home/celeadmin/backups/gate-b-runtime.env` mode 600: `REDIS_URL` localhost, `ENCRYPTION_KEY` present (64 hex), `FORCE_RESET_ADMIN_PASSWORD=false`. Values not printed. Production `.env` has no `ENCRYPTION_KEY` / `REDIS_URL`. Redis localhost **PONG**. Uploads **396**.

---

## 9. Authorization and execution block

```
ADMIN P0: ACCEPTED. Do not repeat administrator diagnostics. Do not redeploy Gate A.

TRIAD (frozen, do not rebuild):
  e2518b707a5d7a5acca06dbabd20c445c9ee59f4
  BUILD_ID 2zVi4Pdq32YKYfmRt_cjr
  artifact SHA-256 f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8

POST-RECOVERY PASSWORD-HASH BASELINE:
  f01519512a869c276dc6765bf456773525542b6b20cc9adf30b9364b10650ff9
  user-id SHA 838aa027f588072f991ebc28bb88e8627cfbd83ffa69a82fff51c71e8f40247b
  only SUPER_ADMIN hash changed; 21 other hashes unchanged

SCRIPT CHECKSUMS:
  gate-b-cutover.sh   f3b5ed170e16104a68fe500e5034bcee682bdc15c7a71a05e2088c1bfcbd4854
  gate-b-rollback.sh  23997cf6ff50e97fd9d82a74cbdd0c6821a23d0188dc4fabb62e167e06eebb14
  gate-b-lib.sh       2b64c3d695076d840f67b2e0525739958c912b26a2a11b69fb9f43eafdcca370
  prisma-migrations   a2c376622dbc47d37b6a5d4db576994c63ff394f81a6d3581cdbaee300f2ebc9

PREFLIGHT ONLY:
  CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B=1 \
  CELEVENTIC_GATE_B_COMMIT=e2518b707a5d7a5acca06dbabd20c445c9ee59f4 \
  CELEVENTIC_GATE_B_BUILD_ID=2zVi4Pdq32YKYfmRt_cjr \
  CELEVENTIC_GATE_B_ARTIFACT_SHA=f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8 \
  CELEVENTIC_GATE_B_PREFLIGHT_ONLY=1 \
  bash /home/celeadmin/celeventic-release-artifacts/release-b-e2518b70/scripts/gate-b-cutover.sh

DEPLOY (interactive sudo; only after written authorization of this triad AND these checksums):
  CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B=1 \
  CELEVENTIC_GATE_B_COMMIT=e2518b707a5d7a5acca06dbabd20c445c9ee59f4 \
  CELEVENTIC_GATE_B_BUILD_ID=2zVi4Pdq32YKYfmRt_cjr \
  CELEVENTIC_GATE_B_ARTIFACT_SHA=f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8 \
  bash /home/celeadmin/celeventic-release-artifacts/release-b-e2518b70/scripts/gate-b-cutover.sh

ROLLBACK:
  CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B_ROLLBACK=1 \
  bash /home/celeadmin/celeventic-release-artifacts/release-b-e2518b70/scripts/gate-b-rollback.sh
  If writes reopened or financial/customer fingerprints drifted, automatic DB restore is refused.

POST-DEPLOY VERIFY:
  www /api/health = e2518b70 / 2zVi4Pdq32YKYfmRt_cjr
  preview :3000 still c1e88f98 / nJPaPoDUN1DI9keYa-RsZ
  schema 61; users 22; password-hash SHA = freeze SHA; wallet 2700; payments 8727
  uploads mapped; worker heartbeat; founder admin login on www
  unconfigured providers remain disabled; no live Paystack charges

ESTIMATED DOWNTIME: 10–20 minutes
GO: preparation complete for e2518b70 with post-recovery baseline.
NO-GO: production cutover until the founder authorizes this exact block.
```

Unsigned authorization = no production execution.
