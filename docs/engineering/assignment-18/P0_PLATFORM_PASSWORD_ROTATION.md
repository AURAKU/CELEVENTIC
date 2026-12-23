# P0 — 9 December platform password rotation

**Captured:** 2026-12-23T15:00Z  
**Live www:** Gate A `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_` — **not restarted**  
**Production mutation this pass:** none

This note records what changed the three platform password hashes. It does **not** print passwords, emails, or raw hashes.

## What changed

Exactly three live hashes differ from the Hostinger cutover copy and from `/home/celeadmin/migration/before-password-rotation-20261209-153734.db`:

| Account | Role | `updatedAt` UTC | Hash vs pre-rotation |
|---|---|---|---|
| `cmrhu1d9g0000lan2wpp6n6cp` | `SUPER_ADMIN` | `2026-12-09T16:34:30.719Z` | changed |
| `cmrhu1din0001lan2u10xy1lk` | demo `ORGANIZER` | `2026-12-09T15:37:36.305Z` | changed |
| `cmrhu1dri0002lan27qqmyh84` | demo `VENDOR` | `2026-12-09T15:37:36.305Z` | changed |

The other 19 customer organizer hashes are unchanged versus Hostinger and the pre-rotation snapshot. Live hashes still match daily backup `production-20261209.db` taken `2026-12-09T16:58:41Z`. No later hash rewrite is present.

## Cause

1. At `2026-12-09T15:37:34Z` an operator wrote a named pre-rotation snapshot. Demo organizer and demo vendor rows were rewritten **1.4 seconds later**, at the same millisecond. That is an intentional platform-account rotation, not a customer password change.
2. `SUPER_ADMIN` was rewritten separately at `2026-12-09T16:34:30.719Z`. Demo organizer and demo vendor `updatedAt` did not move at 16:34, so this was not a full three-account `ensurePlatformAccounts` pass.
3. Isolated bcrypt: the documented Hostinger-era platform bootstrap credentials **match** the pre-rotation hashes and **do not match** the live hashes. The password **values** changed. A bcrypt rehash of the same secret is ruled out.
4. Live `sessionInvalidatedAt` remains null on all three rows. Live `audit_logs` on 9 December contain no `password_reset_by_admin` rows. Completed forgot-password and the admin reset-password API are therefore not the recorded path.
5. `SUPER_ADMIN` `lastLoginAt` remains `2026-12-09T13:48:13.718Z`, which is **before** the 16:34 rewrite. The post-rotation administrator credential has never produced a successful login on this row.

The exact operator command is not in surviving journals. The backup name, 1.4-second gap, two-stage timestamps, and credential mismatch are sufficient to classify this as a 9 December platform password rotation.

## Recurrence guards

Release B now refuses `FORCE_RESET_ADMIN_PASSWORD=true` in production inside `ensurePlatformAccounts` and `/api/setup/ensure-admin`. Gate B cutover also refuses that flag and requires the live password-hash identity SHA to stay unchanged across migrate.

Do **not** run `npm run seed:admin`, `npm run db:ensure-admin`, `npm run db:deploy`, or `prisma db seed` against production.

Current live process `FORCE_RESET_ADMIN_PASSWORD` is `false`. Gate B remains closed.
