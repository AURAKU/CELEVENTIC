# Assignment 18 — Release B final cutover preparation

**Captured:** 2026-12-23T15:16Z  
**Authorization:** Founder **GO for preparation**. Production execution **NOT authorized**.  
**Gate B:** **CLOSED**  
**Technical production decision:** **NO-GO** until the founder authorizes the exact triad **and** this procedure, completes authentication acceptance, and records 12B disposition.

CI success is not production deployment. Isolated candidate success is not live matching.

Prior triads `be3c392a` / `Itox_9aEAXCmPSUz3hTvT`, `8d6245b8` / `_sPQez-05lYDi59KvnHbB`, and `a136f061` / `d1gA_ZQVSHyAZnzm0Eqfo` are superseded as the deploy identity.

Durable artifact: `/home/celeadmin/celeventic-release-artifacts/release-b-e2518b70/`

---

## 1. Final candidate triad

| Field | Value | Status |
|---|---|---|
| Branch | `release/a18-unified-candidate` | **VERIFIED** candidate `e2518b70` pushed 14:53Z |
| Commit | `e2518b707a5d7a5acca06dbabd20c445c9ee59f4` | **VERIFIED** |
| BUILD_ID | `2zVi4Pdq32YKYfmRt_cjr` | **VERIFIED** artifact and CI portability health |
| CI | [`51361512295`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51361512295) **success** completed `2026-12-23T15:07:53Z` | **VERIFIED** `gh run view` |
| Artifact | `/home/celeadmin/celeventic-release-artifacts/release-b-e2518b70/integration-e2518b707a5d-2zVi4Pdq32YKYfmRt_cjr.tar.gz` | **VERIFIED** durable copy of `/tmp/a18-rc-e2518b70-ci/` |
| Artifact SHA-256 | `f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8` | **VERIFIED** recomputed 15:16Z |
| `sourceCommit` | `e2518b707a5d7a5acca06dbabd20c445c9ee59f4` | **VERIFIED** `build-manifest.json` |
| SHA256SUMS | tar **OK** | **VERIFIED** |
| CI portability | health, auth page, protected route, disposable customer/admin login **PASS** | **VERIFIED** `portability-report.json` |

### Surfaces left unchanged

| Surface | Identity 15:15Z | Status |
|---|---|---|
| www / `:3001` | `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_` | **VERIFIED** Gate A still live; PID `3917000`; started `2026-12-23T11:08:02.636Z` |
| Preview `:3000` | `c1e88f98` / `nJPaPoDUN1DI9keYa-RsZ` | **VERIFIED** untouched |
| Live schema | **42** migrations, **22** users | **VERIFIED** read-only |
| `FORCE_RESET_ADMIN_PASSWORD` | `false` | **VERIFIED** keys-only |
| `CELEVENTIC_AUTH_DIAG` | unset | **VERIFIED** |

---

## 2. Checksum-pinned scripts

| File | SHA-256 |
|---|---|
| [`scripts/gate-b-cutover.sh`](./scripts/gate-b-cutover.sh) | `328b3c1e314f1278563ae3d36f08f40f936ca4f7004453f8a8aef122327f7aa1` |
| [`scripts/gate-b-rollback.sh`](./scripts/gate-b-rollback.sh) | `23997cf6ff50e97fd9d82a74cbdd0c6821a23d0188dc4fabb62e167e06eebb14` |
| [`scripts/gate-b-lib.sh`](./scripts/gate-b-lib.sh) | `2b64c3d695076d840f67b2e0525739958c912b26a2a11b69fb9f43eafdcca370` |
| [`scripts/gate-b-runtime.env.example`](./scripts/gate-b-runtime.env.example) | `4be09a5e2274a302b1c3bb95e24d61ec36cf73056970f9d41a4bab45295e7d79` |

A later procedure-pin commit may sit on the branch after `e2518b70`. The deploy artifact remains `e2518b70` / `2zVi4Pdq32YKYfmRt_cjr`. Do not rebuild the triad merely because procedure docs were pinned.

Copies also live under `/home/celeadmin/celeventic-release-artifacts/release-b-e2518b70/scripts/`.

The cutover script refuses:

- missing founder authorization or a mismatched triad
- missing overlay `REDIS_URL` / `ENCRYPTION_KEY`
- `FORCE_RESET_ADMIN_PASSWORD=true`
- live password-hash identity drift after migrate

Unauthorized invocation refuses with exit 2. This preparation did **not** freeze, migrate, or deploy.

---

## 3. Redis, encryption key, and overlay

| Check | Result | Status |
|---|---|---|
| Listen | `127.0.0.1:6379` only (prior Gate B prep) | **VERIFIED** reuse |
| PING localhost | `PONG` | **VERIFIED** 15:16Z |
| Production `.env` `REDIS_URL` | key absent | **VERIFIED** keys-only |
| Production `.env` `ENCRYPTION_KEY` | key absent | **VERIFIED** keys-only |
| Overlay `/home/celeadmin/backups/gate-b-runtime.env` | mode `600`; `REDIS_URL` present and localhost; `ENCRYPTION_KEY` present, length 64 hex; `FORCE_RESET_ADMIN_PASSWORD=false` | **VERIFIED** keys-only 15:06Z. Values were **not** printed. |

Do **not** overwrite a later-discovered existing `ENCRYPTION_KEY`. Do **not** write production `.env` in this step. Never paste key values into chat, git, Guide, or tickets.

Read-only live `api_settings` previously showed **0** non-empty `encryptedKey`. Isolated backup census of `v2:` ciphertext: **0**. The original encryption key is not required to decrypt existing stored provider credentials. A **new** `ENCRYPTION_KEY` remains required before Release B production encrypt/decrypt.

---

## 4. Reused rehearsal evidence

Isolated 42→61 migrate, web+worker rehearsal on `:3052`, freeze invariants, and rollback-rule encoding from the 12:51Z preparation remain valid for schema and finance identity. They were **not** repeated on live production.

| Invariant | Pre | Post copy |
|---|---|---|
| Users | 22 | 22 |
| User-id SHA-256 | `838aa027f588072f991ebc28bb88e8627cfbd83ffa69a82fff51c71e8f40247b` | unchanged |
| Password-hash identity SHA-256 | `1d7ca937567ffd2fb544ab29c2738e09f62c857354e74eb97cd86c1a9844f09b` | unchanged on the rehearsed copy |
| Payments / wallets | 36 / 10 | unchanged |
| Wallet sum / payment sum | 2700 / 8727 | unchanged |

At go-live use the freeze backup from the authorized window, not a stale hourly file.

---

## 5. Rollback rule

**An older database must NOT be automatically restored after new customer or financial transactions have occurred, or after production writes reopen.**

[`scripts/gate-b-rollback.sh`](./scripts/gate-b-rollback.sh) encodes that rule:

- If `WRITES_REOPENED=1` or live payment/wallet/user fingerprints drifted: exit 3, refuse DB restore.
- If writes never reopened: restore the freeze backup, remove Gate B drop-ins, restore Gate A, expect schema 42.
- Gate A BUILD `UmflPCxFWV_iMjl7_kGb_` is **not** a safe automatic app rollback against schema 61.
- If Release B is unhealthy after writes reopen, repair the authorized `e2518b70` / `2zVi4Pdq32YKYfmRt_cjr` runtime against the current schema 61 database.

---

## 6. Authentication acceptance before cutover

Founder www login on current Gate A remains **NOT VERIFIED**. Isolated CI portability logins used disposable lab accounts and do **not** prove founder credentials.

Required before a later deploy authorization:

1. Isolated diagnostic, one attempt per account, if the founder authorizes [`P0_AUTH_DIAGNOSTIC_PROCEDURE.md`](./P0_AUTH_DIAGNOSTIC_PROCEDURE.md).
2. Administrator recovery only after [`P0_ADMIN_ACCOUNT_RECOVERY.md`](./P0_ADMIN_ACCOUNT_RECOVERY.md) authorization. Do **not** auto-reset.
3. After any later authorized cutover, founder signed-in www login as administrator and as the existing customer.

Live RESEND credentials are missing, so `/auth/forgot-password` mail cannot be treated as available.

---

## 7. Configuration engine and commercial gaps

Do **not** silently waive these.

### Critical blockers for production GO

| ID | Status | Why it blocks |
|---|---|---|
| Founder Gate B authorization of this triad **and** procedure checksums | missing | Gate B closed |
| Signed-in customer + admin login on current www | **NOT VERIFIED** | founder acceptance |
| D12B-01 centralized configuration engine | **NOT IMPLEMENTED** | Assignment 12B constitution release blocker |
| Assignment 12B commercial acceptance | **NOT COMPLETE** | D12B-02–11 remain PARTIAL / BLOCKED / open |
| Live Paystack | `connected: false` | credentials missing; live money separately controlled |

### Founder-deferred improvements (require explicit written acceptance if cutover proceeds)

- D12B-05 distinct admin roles
- D12B-02 untyped admin settings
- D12B-03 `isServiceEnabled()` fail-open on settings read throw
- D12B-04 invitation flag PATCH audit/cache
- D12B-06 incomplete control census
- D12B-07 OpenAPI / per-handler acceptance
- D12B-10 incomplete admin mutation audit
- Google OAuth credentials missing
- Provider sandbox/live keys missing
- M4 `a018c2d1` unpublished
- Visual browser pass on candidate UI

---

## 8. Founder action block

```
AUTHENTICATION (no production restart):
  Confirm whether the 23 December administrator password was the
  post-rotation credential or the pre-rotation Hostinger-era credential.
  If needed, write AUTHORIZE_ADMIN_PASSWORD_DIAGNOSTIC for one isolated
  attempt per account using P0_AUTH_DIAGNOSTIC_PROCEDURE.md.
  If the post-rotation administrator password is not possessed, write
  AUTHORIZE_ADMIN_PASSWORD_RECOVERY. Do not reset automatically.

SECURE CONFIG:
  Overlay /home/celeadmin/backups/gate-b-runtime.env is present mode 600
  with REDIS_URL and ENCRYPTION_KEY. Do not paste values. Do not overwrite
  a later-discovered existing ENCRYPTION_KEY. Do not write production .env.

SCRIPT CHECKSUMS:
  gate-b-cutover.sh   328b3c1e314f1278563ae3d36f08f40f936ca4f7004453f8a8aef122327f7aa1
  gate-b-rollback.sh  23997cf6ff50e97fd9d82a74cbdd0c6821a23d0188dc4fabb62e167e06eebb14
  gate-b-lib.sh       2b64c3d695076d840f67b2e0525739958c912b26a2a11b69fb9f43eafdcca370

PREFLIGHT ONLY (no production mutation):
  CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B=1 \
  CELEVENTIC_GATE_B_COMMIT=e2518b707a5d7a5acca06dbabd20c445c9ee59f4 \
  CELEVENTIC_GATE_B_BUILD_ID=2zVi4Pdq32YKYfmRt_cjr \
  CELEVENTIC_GATE_B_ARTIFACT_SHA=f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8 \
  CELEVENTIC_GATE_B_PREFLIGHT_ONLY=1 \
  bash /home/celeadmin/celeventic-release-artifacts/release-b-e2518b70/scripts/gate-b-cutover.sh

DEPLOYMENT COMMAND (only after written authorization of this exact triad AND procedure,
and after authentication acceptance):
  CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B=1 \
  CELEVENTIC_GATE_B_COMMIT=e2518b707a5d7a5acca06dbabd20c445c9ee59f4 \
  CELEVENTIC_GATE_B_BUILD_ID=2zVi4Pdq32YKYfmRt_cjr \
  CELEVENTIC_GATE_B_ARTIFACT_SHA=f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8 \
  bash /home/celeadmin/celeventic-release-artifacts/release-b-e2518b70/scripts/gate-b-cutover.sh

ROLLBACK:
  CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B_ROLLBACK=1 \
  bash /home/celeadmin/celeventic-release-artifacts/release-b-e2518b70/scripts/gate-b-rollback.sh
  If writes reopened or financial/customer fingerprints drifted, the script refuses automatic DB restore.

ESTIMATED DOWNTIME if later authorized: 10–20 minutes
  (freeze, consistent backup, isolated migrate proof, live 42→61, artifact extract, web+worker start, smoke).

GO / NO-GO:
  Preparation: GO complete for identity e2518b70.
  Production cutover: NO-GO. Gate B CLOSED.
  CI success is not production deployment.
```

Unsigned authorization = no production execution.
