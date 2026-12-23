# P0 — sanitized authentication diagnostic procedure

**Status:** PREPARED — **NOT EXECUTED**  
**Production restart:** **FORBIDDEN** in this procedure  
**Gate B:** **CLOSED**  
**Live www:** leave `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_` running

This procedure exists because production logs cannot prove the founder email failure stage. It is **not** a Gate A hotfix, **not** a password reset, and **not** authorization to deploy Release B.

## Allowed output

Print **only**:

- `reason` (`USER_NOT_FOUND`, `WRONG_PASSWORD`, `NO_PASSWORD_HASH`, `ACCOUNT_SUSPENDED`, `EMAIL_NOT_VERIFIED`, `AMBIGUOUS_IDENTITY`, `MISSING_CREDENTIALS`, `DATABASE_ERROR`, or `OK`)
- `userId` when a unique row is found
- `role` when a unique row is found

Do **not** print or store emails, phones, passwords, raw hashes, tokens, cookies, or secrets.

## Scope

One founder-assisted attempt for the administrator account, then one founder-assisted attempt for the customer account. Stop after those two attempts.

## Preferred path — isolated copy, no production restart

Use this path first. It does not touch `:3001`, `:3000`, `celeventic.service`, or live `production.db`.

1. Confirm live health is still Gate A `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_`.
2. Make a fresh read-only SQLite backup of live `production.db` into a mode-`700` directory. Do not open the live file for write.
3. The founder types the identifier and password **locally**. The verifier never echoes them.
4. Prefer [`scripts/p0-isolated-email-verify.mjs`](./scripts/p0-isolated-email-verify.mjs). It reads identifier and password from the environment, never echoes them, and prints only `reason`, `userId`, and `role`. Run the same Gate A email stages used on www:
   - missing identifier or password → `MISSING_CREDENTIALS`
   - email: trim, lowercase, exact `email` match
   - 0 hits → `USER_NOT_FOUND`
   - >1 hit → `AMBIGUOUS_IDENTITY`
   - `SUSPENDED` → `ACCOUNT_SUSPENDED`
   - `PENDING_VERIFICATION` and unverified and not platform admin → `EMAIL_NOT_VERIFIED`
   - missing hash → `NO_PASSWORD_HASH`
   - bcrypt compare fail → `WRONG_PASSWORD`
   - bcrypt compare success → `OK`
5. Print only `reason`, `userId`, and `role`.
6. Delete the isolated copy after the two attempts. Do not copy hashes off-host.

This isolated path proves whether the typed credentials match the current live hashes. It does **not** by itself prove a www cookie, CSRF, or origin failure. If isolated result is `OK` and www still fails, the remaining stage is session/cookie/origin, not password verification.

## Live www path — not authorized here

Live Gate A compiled `authLog` is silent in production. Enabling diagnostics on www would require a new dist **and** a service restart. That restart is **NO-GO** without a later explicit founder authorization.

If a later authorization is granted:

1. Use a dist whose diagnostics persist **only** `ts`, `event`, `reason`, `identifierType`, and `method`. Release B `e2518b70` sanitizer drops `userId`, emails, hashes, and passwords.
2. Set `CELEVENTIC_AUTH_DIAG=1` for a short `CELEVENTIC_AUTH_DIAG_UNTIL` window.
3. One founder login per account.
4. Capture reason codes only.
5. Unset the flag immediately and restart only if that later authorization includes restart.

Do **not** execute the live path from this document.

## After a confirmed result

| Isolated / diag result | Next action |
|---|---|
| `OK` | Do not reset. Investigate www session/origin only if live still fails. |
| `WRONG_PASSWORD` | Credential mismatch is then confirmed. Present `/auth/forgot-password` for **founder approval**. Do not reset automatically. |
| `USER_NOT_FOUND` | Identifier did not match a live row. Do not reset a different account. |
| `ACCOUNT_SUSPENDED` / `EMAIL_NOT_VERIFIED` / `NO_PASSWORD_HASH` | Use the existing admin recovery for that exact `userId` after founder approval. |
| No attempt performed | Stage remains **UNPROVEN**. |

## Explicit non-actions

- Do not set `APPLY_RESTART=1`
- Do not restart `celeventic.service`
- Do not deploy Gate A phone hotfix
- Do not deploy Release B
- Do not rewrite hashes
- Do not leave diagnostics enabled
