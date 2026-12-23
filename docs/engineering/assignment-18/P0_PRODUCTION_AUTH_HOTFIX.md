# P0 — production authentication failure

**Captured:** 2026-12-23T14:30Z  
**Status:** phone-identity patch **IMPLEMENTED** on Release B `e2518b70`; production password-reset recurrence guard **IMPLEMENTED**; email-path code defect **NOT FOUND**; founder email failure stage **UNPROVEN**  
**Gate B:** **CLOSED**  
**Live www:** Gate A `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_` — **not restarted**, **not mutated**

Phone normalization does **not** repair the founder email failures. The founder confirmed both affected logins used **email**. Neither used phone.

## Symptom

Founder www login for the Celeventic administrator account and an existing customer account failed with generic `auth.wrong_credentials` (`CredentialsSignin`). Live stack: Gate A `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_`, schema 42, 22 users.

## What is confirmed

| Item | Result |
|---|---|
| Identifier type | Administrator **email**; customer **email**. Phone unused. |
| Administrator identity | Unique `SUPER_ADMIN` `cmrhu1d9g0000lan2wpp6n6cp`. No phone. Gate A lookup of the stored administrator email hits that row. |
| Customer identity | **Not unique** among 20 `ORGANIZER` rows. Typed customer email was not captured. |
| Live email hygiene | 22/22 emails present; 0 duplicates; all stored lowercase and trimmed. |
| Live hashes | 22/22 present, all bcrypt `$2b`; isolated compare threw on 0/22. |
| Live status | 22/22 `ACTIVE`. `two_factor_auth` rows: 0. |
| Gate A compiled email path | `trim` → `includes("@")` → `toLowerCase()` → `findFirst({ email })`. Isolated copy: 22/22 stored emails resolve uniquely, including uppercased and padded variants. |
| Hostinger vs live hashes | 3 platform hashes changed 2026-12-09 (`SUPER_ADMIN`, demo organizer, demo vendor). 19 customer organizer hashes unchanged. Hostinger hashes equal pre-rotation hashes. |
| Hostinger-era platform default vs live | Isolated bcrypt: Hostinger-era platform defaults **match** Hostinger and pre-rotation hashes and **do not match** live hashes. This is **not** proof of the password the founder typed. |
| `lastLoginAt` | `SUPER_ADMIN` true UTC **2026-12-09T13:48:13.718Z**. Prior 2025 dating was a conversion error. Organizer `cms8r1epd016ilat14r5kvjtr` **2026-12-23T13:06:24.617Z** can be a founder customer, and does **not** clear the failed customer attempt. |
| Production logs | No `[auth]` lines and no reason codes. Live Gate A `authLog` is silent unless `NODE_ENV=development`. |
| Email-path code defect | **None found** on lookup, normalization, bcrypt, or live config. |

## Exact failure stage

**UNPROVEN** for both founder attempts.

Production logs cannot prove `USER_NOT_FOUND` versus `WRONG_PASSWORD`. Both map to the same `CredentialsSignin` / `auth.wrong_credentials` UI. The typed passwords are unknown. Do **not** declare `WRONG_PASSWORD` without evidence that the typed password failed verification.

Ruled out on the isolated live copy for a correctly typed registered email: missing hash, non-bcrypt algorithm, suspended account, `PENDING_VERIFICATION` gate, duplicate email, mixed-case stored email, and phone-format mismatch.

Remaining action to prove the stage: the checksum-verified diagnostic procedure in [`P0_AUTH_DIAGNOSTIC_PROCEDURE.md`](./P0_AUTH_DIAGNOSTIC_PROCEDURE.md). That procedure was **not executed**. Production was **not** restarted.

Full evidence: [`P0_EMAIL_AUTHENTICATION_INVESTIGATION.md`](./P0_EMAIL_AUTHENTICATION_INVESTIGATION.md).

## Phone hotfix (separate from email)

Release B `e2518b70` contains country-aware phone identity, fail-closed ambiguous lookup, auth regression tests, and the production platform-password reset refusal. This phone work remains required for mixed `0…` / `+233…` storage. It does not resolve the founder email failures.

Do **not** deploy a Gate A phone hotfix. Prefer one coordinated Release B deployment after founder authorization. `APPLY_RESTART=1` is **NO-GO**.

## December 9 platform rotation

The three platform hashes were rotated on 9 December. See [`P0_PLATFORM_PASSWORD_ROTATION.md`](./P0_PLATFORM_PASSWORD_ROTATION.md). Hostinger-era platform bootstrap credentials no longer match the live hashes. Customer hashes were not rotated. Production reset recurrence is refused by the Release B ensure-platform guard.

## Recovery

Attempt-level credential mismatch is **not confirmed** until the founder confirms the typed password or completes the isolated diagnostic. Do **not** reset passwords automatically. Administrator recovery, if later authorized, is [`P0_ADMIN_ACCOUNT_RECOVERY.md`](./P0_ADMIN_ACCOUNT_RECOVERY.md). Live RESEND credentials are missing, so `/auth/forgot-password` mail cannot be treated as available.

## Production cutover

**Administrator www login:** founder confirmed **PASSED** 2026-12-23 after authorized recovery. Administrator P0 is **closed**. Gate A was **not** redeployed. Customer forgot-password mail is **not** verified (Resend missing; live endpoint 503 without Redis in-process). Gate B remains closed until written authorization of frozen triad `e2518b70` / `2zVi4Pdq32YKYfmRt_cjr`.
