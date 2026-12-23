# P0 — administrator account recovery

**Status:** PREPARED — **NOT EXECUTED**  
**Automatic reset:** **FORBIDDEN**  
**Production restart:** **FORBIDDEN**  
**Gate B:** **CLOSED**

The live `SUPER_ADMIN` password hash was rotated on `2026-12-09T16:34:30.719Z`. The Hostinger-era bootstrap credential no longer matches that hash. `lastLoginAt` has not moved since before the rotation. Whether the founder still possesses the post-rotation password is **not confirmed**.

Do **not** restore the pre-rotation hash. Do **not** run platform seed/ensure reset. Do **not** rewrite any customer hash.

## Required founder authorization

Recovery starts only after the founder writes one of:

1. `AUTHORIZE_ADMIN_PASSWORD_DIAGNOSTIC` — one isolated identifier/password attempt using [`P0_AUTH_DIAGNOSTIC_PROCEDURE.md`](./P0_AUTH_DIAGNOSTIC_PROCEDURE.md)
2. `AUTHORIZE_ADMIN_PASSWORD_RECOVERY` — recover administrator access after a confirmed mismatch or confirmed lost post-rotation credential

No recovery command may run from this document alone.

## Existing secure paths

| Path | Current live fitness |
|---|---|
| `/auth/forgot-password` | Implemented and non-enumerating. Live RESEND credentials are **missing**, so reset mail cannot be treated as available. |
| Admin `/api/admin/users/reset-password` | Requires an already signed-in administrator. Unusable while administrator login is failing. |
| Isolated diagnostic | Preferred first step. No production restart. Prints only `reason`, `userId`, `role`. |

## If recovery is authorized

1. Reconfirm live health is still Gate A `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_`.
2. Take a fresh read-only backup of `production.db`. Do not open the live file for write until the founder authorizes the write window.
3. Recover **only** `SUPER_ADMIN` `cmrhu1d9g0000lan2wpp6n6cp`.
4. The founder types the replacement password locally. The operator never echoes, stores, or logs it.
5. Write a new bcrypt hash for that one `userId` only, set `sessionInvalidatedAt`, and record an audit row that contains no password.
6. Confirm the other 21 password hashes are unchanged.
7. Founder signs in on www with the replacement credential.
8. Disable any temporary diagnostic flag immediately.

Customer recovery, if later required, uses the same authorization rule and must not touch the administrator row unless separately authorized.

## Explicit non-actions

- Do not set `APPLY_RESTART=1`
- Do not set `FORCE_RESET_ADMIN_PASSWORD=true`
- Do not call `/api/setup/ensure-admin` to recover access
- Do not deploy Release B from this document
- Do not restore `/home/celeadmin/migration/before-password-rotation-20261209-153734.db`
