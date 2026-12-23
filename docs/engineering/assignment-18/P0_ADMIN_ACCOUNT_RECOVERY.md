# P0 — administrator account recovery

**Status:** **EXECUTED AND ACCEPTED** — founder confirmed administrator login on www.celeventic.com  
**Automatic reset:** **FORBIDDEN**  
**Production restart:** **FORBIDDEN** (Gate A not redeployed)  
**Gate B:** **CLOSED** until written Release B authorization  
**Release B:** frozen at `e2518b70` / `2zVi4Pdq32YKYfmRt_cjr` / artifact SHA `f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8`

Administrator P0 authentication is **closed**. Do not repeat administrator diagnostics.

## Confirmed diagnostic (already executed — do not repeat)

The founder used the original Hostinger-era administrator password against isolated copies of the same existing `SUPER_ADMIN` account:

| Source | Result |
|---|---|
| Hostinger copy | `OK` |
| Hetzner live copy | `WRONG_PASSWORD` |

Customer diagnostic is complete: `WRONG_PASSWORD` against both databases.

Both databases resolved the same existing `SUPER_ADMIN` `cmrhu1d9g0000lan2wpp6n6cp`. The Hostinger-era password matches the Hostinger hash and does not match the live Hetzner hash.

Do **not** restore the pre-rotation hash. Do **not** run platform seed/ensure reset. Do **not** rewrite any customer hash. Do **not** repeat diagnostics.

## Final safety checks (2026-12-23)

| Check | Result |
|---|---|
| 1. Isolated copy of live production schema, integer DATETIME, audit insert | **PASS** — `VACUUM INTO` lab copy `integrity_check=ok`; dummy recovery `mode=ISOLATED_COPY` `status=RECOVERED`; `sessionInvalidatedAt`/`updatedAt`/`audit createdAt` stored as **integer ms**; audit `UPDATE` / `user` / `p0_admin_password_recovery`; 22 users preserved; other hashes unchanged. Live `production.db` SHA unchanged. |
| 2. Backup `integrity_check` before password UPDATE | **PASS** — writer `VACUUM INTO` backup → `PRAGMA integrity_check` must be `ok` → only then `BEGIN IMMEDIATE` UPDATE. Isolated run printed `backupIntegrity=ok`. Corrupt clone refused `BACKUP_FAILED` with admin hash unchanged. |
| 3. Running Gate A honors `sessionInvalidatedAt` | **PASS** — live `:3001` `NEXT_DIST_DIR=.next-verify`. jwt callback calls `isTokenIssuedBeforeInvalidation(token.iat, synced.sessionInvalidatedAt)` and `invalidateAuthToken` with `reason: "force_logout"`. Comparison: `tokenIat * 1000 < sessionInvalidatedAt.getTime()`. Compiled: `e&&f&&1e3*e<f.getTime()`. Prisma hydrates integer-ms `DATETIME` as `Date`. |
| 4. bcrypt 72-byte limit | **PASS** — UTF-8 byte length `> 72` refused (`PASSWORD_BCRYPT_LIMIT`); 72-byte `--self-test` recovered. No truncation. Hash prefix `$2b$12$`. Wrapper re-prompts once then fail-closed. |
| 5. Checksum-pinned command | **PASS** — below. Live recovery still requires this token and has **not** been executed. |

## Required founder authorization

Recovery starts only after the founder writes:

`AUTHORIZE_ADMIN_PASSWORD_RECOVERY`

No recovery command may run from this document alone.

## Recovery mechanics (when authorized)

1. Preserve `cmrhu1d9g0000lan2wpp6n6cp` — same id, `SUPER_ADMIN` role, status, and associated records.
2. Founder types a new password twice on a local TTY. Input is hidden. The password is never placed in argv, environment, history, logs, files, or chat.
3. Hash with the application implementation: `bcryptjs` at **12** rounds (`src/lib/auth/password.ts` `hashPassword`). Passwords longer than **72 UTF-8 bytes** are refused (bcrypt would otherwise truncate).
4. `VACUUM INTO` a lab backup and require `PRAGMA integrity_check = ok` **before** any password UPDATE.
5. Write that hash to the one administrator row only. Store `sessionInvalidatedAt` and `updatedAt` as Unix milliseconds (production DATETIME format).
6. Delete `sessions` rows for that `userId` so existing administrator JWTs and DB sessions cannot continue.
7. Insert a sanitized `audit_logs` row (`UPDATE` / `user` / `p0_admin_password_recovery`) with no password, email, or hash.
8. Confirm every other password hash is unchanged.
9. Do not restart production. JWT invalidation is read on the next request.
10. Founder signs in on www with the replacement credential.

## Exact interactive command

**Do not run again.** Founder executed recovery and confirmed www administrator login. Re-running would rotate the live administrator hash a second time.

Historical command (already used):

```bash
set -euo pipefail
cd /tmp/p0-admin-recovery-20261223T1634Z
sha256sum -c <<'EOF'
4698bfefcec5e3fdefc71e803ab8cb92c24023d6c06e78bff10d7688f24c7e56  run-admin-password-recovery.sh
24b071e5b1160f127aa2bce6f2d40b6ea3fff9e2e1782fbda4609d7b1f289788  p0-admin-password-recovery.mjs
EOF
unset CELEVENTIC_P0_RECOVERY_TARGET_DB
export CELEVENTIC_P0_RECOVERY_LAB=/tmp/p0-admin-recovery-20261223T1634Z
bash /tmp/p0-admin-recovery-20261223T1634Z/run-admin-password-recovery.sh AUTHORIZE_ADMIN_PASSWORD_RECOVERY
```

Durable copies also live at:

- `docs/engineering/assignment-18/scripts/run-admin-password-recovery.sh` (`4698bfefcec5e3fdefc71e803ab8cb92c24023d6c06e78bff10d7688f24c7e56`)
- `docs/engineering/assignment-18/scripts/p0-admin-password-recovery.mjs` (`24b071e5b1160f127aa2bce6f2d40b6ea3fff9e2e1782fbda4609d7b1f289788`)
- `/tmp/p0-admin-recovery-20261223T1634Z/` (mode 700; lab checksums match repo)

## Explicit non-actions

- Do not set `APPLY_RESTART=1`
- Do not set `FORCE_RESET_ADMIN_PASSWORD=true`
- Do not call `/api/setup/ensure-admin` to recover access
- Do not deploy Release B from this document
- Do not restore `/home/celeadmin/migration/before-password-rotation-20261209-153734.db`
- Do not modify customer accounts
- Do not restart `:3000` or `:3001`
