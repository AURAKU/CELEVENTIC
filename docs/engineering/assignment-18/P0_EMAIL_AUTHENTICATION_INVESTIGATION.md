# P0 — email authentication investigation

**Captured:** 2026-12-23T14:30Z  
**Live www:** Gate A `c1c5b0f62091` / `UmflPCxFWV_iMjl7_kGb_`, PID `3917000`, started `2026-12-23T11:08:02.636Z`  
**Isolated evidence:** `/tmp/p0-email-auth-20261223T1425Z/` (read-only copies; emails, hashes, and passwords were not printed)  
**Production mutation:** none. `:3001` and `:3000` were not restarted.

Founder confirmation used for this pass:

- Administrator login used the Celeventic administrator **email**
- Customer login used an existing customer **email**
- Neither used phone
- Phone normalization is a separate defect and does not resolve these email failures

## 1. Administrator

**Account:** `SUPER_ADMIN` `cmrhu1d9g0000lan2wpp6n6cp`  
**Stage:** lookup of the stored administrator email **succeeds**. Exact founder failure stage **UNPROVEN**.

| Check | Result |
|---|---|
| Rows with `SUPER_ADMIN` | 1 |
| Phone | absent |
| Status / verified | `ACTIVE` / verified |
| Hash | present, `$2b` |
| Stored email | unique, lowercase, trimmed |
| Gate A lookup of stored / uppercased / padded administrator email | 1 hit, same id |
| Founder-confirmed administrator email maps to this `SUPER_ADMIN` row | yes, 1 hit |
| `lastLoginAt` | `2026-12-09T13:48:13.718Z` (unchanged by the founder attempts) |
| Live hash vs Hostinger | changed at `updatedAt` `2026-12-09T16:34:30.719Z` |
| Hostinger-era platform default | matches Hostinger and pre-rotation hashes; does **not** match live hash |

Because the founder confirmed the administrator email, a correctly typed stored administrator email cannot fail as `USER_NOT_FOUND`. `NO_PASSWORD_HASH`, `ACCOUNT_SUSPENDED`, and `EMAIL_NOT_VERIFIED` are ruled out. Empty credentials would show a distinct required-field message. `DATABASE_ERROR` would show a distinct unavailable message.

`WRONG_PASSWORD` is **not** confirmed. The typed password is unknown. Hostinger-era default mismatch versus the live hash is a credential-era fact, not proof of what was typed. `lastLoginAt` proves the founder attempts did not succeed.

## 2. Customer

**Account:** **not uniquely identified** among 20 `ORGANIZER` rows.  
**Stage:** for every registered live email, Gate A lookup succeeds. Exact founder failure stage **UNPROVEN**.

| Check | Result |
|---|---|
| Organizer rows | 20, all `ACTIVE` |
| Demo organizer | `cmrhu1din0001lan2u10xy1lk` (platform account; hash changed 2026-12-09) |
| Remaining organizers | 19; hashes unchanged versus Hostinger |
| Duplicate / mixed-case / untrimmed emails | 0 |
| Gate A lookup of all 22 stored emails | 22/22 unique hits |
| `isVerified=0` on 19 organizers | does **not** block login; Gate A blocks only `PENDING_VERIFICATION` |
| Same-day success | organizer `cms8r1epd016ilat14r5kvjtr` at `2026-12-23T13:06:24.617Z` |

The 13:06 organizer **can** be the founder customer: it is not a platform demo account, and its hash is unchanged versus Hostinger. The 13:06 event is a **successful** credentials login. The founder reported a later or separate customer email failure (`CredentialsSignin`). Those cannot be the same event. Whether the founder owns that account is unproven. Whether 13:06 used email or phone is also unproven.

Without the typed customer email, the failed customer row cannot be named. If the typed identifier was a registered live email, `USER_NOT_FOUND` is not the stage. If it was not a registered live email, `USER_NOT_FOUND` remains possible. Logs do not record the identifier.

## 3. Live compiled path versus copies

Isolated backup of live DB: `/tmp/p0-email-auth-20261223T1425Z/live.db`  
Hostinger: `/home/celeadmin/migration/final-cutover/production.db`  
Pre-rotation: `/home/celeadmin/migration/before-password-rotation-20261209-153734.db`  
Live process FDs remain on `/home/celeadmin/apps/celeventic-production/prisma/production.db`.

| Surface | Email lookup |
|---|---|
| Live compiled Gate A `.next-verify` chunk `10108.js` | `trim`, `includes("@")`, `toLowerCase()`, `findFirst({ email })` |
| Gate A source on the Hostinger-era tree | same |
| Release B `8d6245b8` | `classifyAuthIdentifier`; lookup tries lowercase and original trimmed email |

Password verification on live and Release B uses bcryptjs compare against `$2…` hashes. No pepper key is present on the live process. Live Gate A has **no** credentials login limiter. Release B limiter without Redis would show “Sign-in is temporarily unavailable…”, which is not the founder message. Redis `PING` returned `PONG` at 14:25Z.

Gate A disk `login-diagnostics.ts` currently contains a later phone-candidate patch. Live compiled dist still uses the original exact phone match. Email path in the live dist is the lowercased exact match. Phone remains separate.

## 4. Hash census

| Comparison | Result |
|---|---|
| Live prefixes | `$2b` = 22; missing = 0 |
| Live vs Hostinger hash changes | 3 (`SUPER_ADMIN`, demo organizer, demo vendor) |
| Unchanged organizer hashes | 19 |
| Hostinger vs pre-rotation hashes | 0 changes |
| Email or phone value changes live vs Hostinger | 0 |

## 5. Logs

`journalctl -u celeventic` in the founder window: readable; **0** `CredentialsSignin`; **0** `[auth]` lines. Live compiled logger does not emit in production. nginx access logs are not readable by this user. Failure stage from logs: **UNPROVEN**.

## 6. Code correction

**No email-path code correction.** Do not treat the phone patch as an email fix. Do not reset passwords from this investigation.

## 7. What remains unproven

- Passwords typed for administrator and customer
- Whether those passwords match the current live hashes
- Which of the 20 organizer emails was used
- Whether the 13:06 login was email or phone, and whether that account is the founder customer
- Per-attempt reason codes

Next restricted step: [`P0_AUTH_DIAGNOSTIC_PROCEDURE.md`](./P0_AUTH_DIAGNOSTIC_PROCEDURE.md). **Not executed.**
