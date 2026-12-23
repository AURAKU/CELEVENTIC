# Assignment 17 — Release A Gate A approval package (P0 correction)

**Captured:** 2026-12-23T10:42Z  
**This document does not authorize deploy.** Production remains on `998b841` / `GeUDPVA1srqOZmr7GsAjB`. Gate A cutover was **not** completed. Gate B remains closed.

## Decision

**Technical GO** for corrected Gate A execution readiness of the **unchanged** Release A artifact, after the systemd preserve defect is fixed and rehearsed.

**Execution remains closed** until the founder issues **renewed** written authorization that names the new script SHA-256 pins below. The 09:26Z authorization covered the previous pins and must not be reused.

Production signed-in customer and administrator login remains **NOT VERIFIED**. A healthy `/api/health` or homepage HTTP 200 is not authentication acceptance.

Media recovery remains **ACCEPTED** from founder evidence at `2026-12-23T08:55:18.754Z`. Discovery, checksum verification, and isolated restoration were not repeated.

## P0 incident — confirmed facts

Founder report: existing customer and administrator credentials cannot access live Celeventic. Both authorized Gate A attempts failed. Public homepage HTTP 200. `/dashboard` and `/admin` still redirect to `https://localhost:3001/api/auth/signin`.

| Attempt | Stamp | Result |
|---|---|---|
| 1 | `20261223T092706Z` | Preflight passed. Failed during systemd preservation. |
| 2 | `20261223T092754Z` | Same failure. |

Journal evidence (`pts/1`):

- `09:27:49Z` `sudo cp -a /etc/systemd/system/celeventic.service` → `/home/celeadmin/backups/gate-a-systemd-20261223T092706Z/celeventic.service`
- `09:27:49Z` `sudo cp -a /etc/systemd/system/celeventic.service.d` → the same preserve directory
- `09:28:03Z` the same two `sudo cp -a` commands for `...T092754Z`

Neither attempt reached extract, drop-in install, or `systemctl stop`. Production identity, cwd, ActiveEnter `2026-12-14T06:59:56Z`, worker, preview, uploads (396), and live database were unchanged after both failures. Destination, Gate A drop-in, and overlay remain absent.

Failed-attempt directories are preserved:

- `/home/celeadmin/backups/gate-a-systemd-20261223T092706Z`
- `/home/celeadmin/backups/gate-a-systemd-20261223T092754Z`

Both still contain `root:root` copies of `celeventic.service`, `celeventic.service.d`, and `network.conf`, plus a `celeadmin` `effective.txt`. Live unit bytes match those copies.

## Root cause — systemd preserve privilege mismatch

Live files:

| Path | Owner | Mode |
|---|---|---|
| `/etc/systemd/system/celeventic.service` | `root:root` | `644` |
| `/etc/systemd/system/celeventic.service.d` | `root:root` | `755` |
| `/etc/systemd/system/celeventic.service.d/network.conf` | `root:root` | `644` |

Previous cutover sequence:

1. `mkdir` preserve directory as `celeadmin`
2. `sudo cp -a` — copies keep **root** ownership
3. `systemctl cat` writes `effective.txt` as `celeadmin`
4. `chmod -R go-rwx "$PRESERVE"` as **celeadmin**

Step 4 cannot change root-owned files. Reproduced at 10:14Z against the actual failed-attempt files and against the live unit: `chmod: Operation not permitted`. Live unit mode remained `644 root`.

This was a deployment-script defect. It was not an artifact, database, or credential defect. The previous safety harness never copied the unit as root, so it did not catch the failure.

`/tmp/celeventic-gate-a.lock` exists from the aborted attempts and is **not held**.

## Corrective diff

Application artifact **unchanged**. No new Release A candidate. No CI rebuild.

`gate-a-cutover.sh` preserve block, before:

```bash
mkdir -p "$PRESERVE"
sudo cp -a "$UNIT" "$PRESERVE/celeventic.service"
sudo cp -a /etc/systemd/system/celeventic.service.d "$PRESERVE/celeventic.service.d"
systemctl cat celeventic.service > "$PRESERVE/effective.txt"
chmod -R go-rwx "$PRESERVE"
```

After:

```bash
gate_a_preserve_systemd "$PRESERVE" "$UNIT" /etc/systemd/system/celeventic.service.d
```

`gate_a_preserve_systemd` in `gate-a-lib.sh`:

- Reads the world-readable `644` unit and drop-ins as `celeadmin`
- Copies with `cp -a` **without sudo**, so copies are `celeadmin:celeadmin`
- Refuses if any preserved path is not owned by the operator
- Sets preserve dir `700` and files `600`
- Byte-compares copies to the live files
- Does not `chmod` `/etc`, does not `chown -R`, does not use `777`

`gate-a-rollback.sh` still restores original systemd behavior by removing the Gate A drop-in and overlay. It does not restore a database and does not rewrite preserve directories. Comment now requires the two failed-attempt directories to stay intact.

No broad ownership change. No unrestricted sudo. Cutover still uses `sudo` only for later `systemctl` and drop-in install.

## New script SHA-256 pins

Previous pins are **retired**.

| Script | SHA-256 |
|---|---|
| `gate-a-cutover.sh` | `56a048c9e601800020cbf51e08e90229dbd3bd91dbda03250881a1152f92742e` |
| `gate-a-rollback.sh` | `a054a5926f684c37de31eafe38c95551dfd4b968c216b7c4f9628716ec0eb753` |
| `gate-a-lib.sh` | `f0d7b70bba0a2db695af261af51b8df424c82bef87c82d820e0eede4c08ff31a` |
| `gate-a-safety-tests.sh` | `1905f98d28eb3502b66c64f12e24a4f7887ba123b60559fa3ca2d4c826331331` |
| `gate-a-preserve-rehearsal.sh` | `d8ab8fdaca9bf575828b56986e5a55e6b65a701f11eacf4054d2a50bf50c9ef0` |

Retired pins (do not execute):

- cutover `1bf196d9e47e7efbc208e227168d3e8a685c53f2f6259daed7635383630b3aa4`
- rollback `1b267391c0cff2ff231651546cf326c0d92523a94e3dd5ed605a8f2e5286f65f`
- lib `940cd195fa29c3bce2a937069ced26d74584cb1bcc3556c1cb6966475c5c94d1`
- safety `8e8642a4321d0b4a48de620ae89fbaa6744d88bcba91b5d735c5e5f977e7a30e`

## Safety harness and preserve rehearsal

```bash
bash docs/engineering/assignment-15/gate-a-preserve-rehearsal.sh
bash docs/engineering/assignment-15/gate-a-safety-tests.sh
```

| Check | Result | Status |
|---|---|---|
| Preserve rehearsal | `PRESERVE_REHEARSAL_PASS` at 10:14:31Z; dest `/tmp/a17-gate-a-preserve-rehearsal-20261223T101431Z` | **VERIFIED** |
| Root-owned chmod EPERM on both failed-attempt dirs | reproduced; files remained `root:root 644` | **VERIFIED** |
| Corrected preserve ownership | copies `celeadmin:celeadmin`; dir `700`; files `600`; bytes match live unit/drop-in | **VERIFIED** |
| Live unit / production identity after rehearsal | unchanged `998b841` / `GeUDPVA1srqOZmr7GsAjB` | **VERIFIED** |
| Isolated `gate-a-safety-tests.sh` | **62 pass, 0 fail** at 10:14Z | **VERIFIED** |
| Production dest / drop-in | still absent | **VERIFIED** |

The rehearsal does not require sudo. It does not stop production.

## Candidate identity (unchanged)

| Item | Value | Status |
|---|---|---|
| Commit | `c1c5b0f62091457156807c9d200b653ad54be973` | **VERIFIED** |
| BUILD_ID | `UmflPCxFWV_iMjl7_kGb_` | **VERIFIED** |
| Inner tarball SHA-256 | `959cc7e60f021a6c70047e729d0ba926ac83a1c7cd2e9cd23342d939949c4fc1` | previously verified; artifact not rebuilt this pass |
| Staging `:3021` | `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_` | **VERIFIED** 10:15Z |
| Schema SHA-256 | `1b724310174761a988e8d8b2ac160f392b381e3fdbfa76790f15833e358fe4f5` | matches production; no migrate |
| Staging `/dashboard` with www forwarded headers | `307` → `https://www.celeventic.com/auth/login?callbackUrl=%2Fdashboard` | **VERIFIED** 10:15Z |

Do not deploy Release B. Do not compile on the host. Do not migrate. Do not restore an older database.

## Host identities (2026-12-23T10:15Z)

| Surface | Commit / BUILD | Evidence |
|---|---|---|
| Production `:3001` | `998b84157e11` / `GeUDPVA1srqOZmr7GsAjB` | `/api/health`; cwd `/home/celeadmin/apps/celeventic-production`; startedAt `2026-12-14T07:00:01.452Z` |
| Preview `:3000` | `c1e88f98dbd7` / `nJPaPoDUN1DI9keYa-RsZ` | `/api/health` |
| Worker | active | production cwd |
| Live www `/` | HTTP 200 | **VERIFIED** |
| Live www `/dashboard` | `307` → `https://localhost:3001/api/auth/signin?callbackUrl=%2Fdashboard` | **VERIFIED** defect remains |
| Live www `/admin` | `307` → `https://localhost:3001/api/auth/signin?callbackUrl=%2Fadmin` | **VERIFIED** defect remains |
| Live www `/auth/login` | HTTP 200; HTML contains no localhost | **VERIFIED** |

Production process `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` are `https://www.celeventic.com`. systemd also sets `AUTH_TRUST_HOST=true`. Nginx sets `Host`, `X-Forwarded-Host`, and `X-Forwarded-Proto`. Current production middleware still builds unauthenticated `/dashboard` and `/admin` redirects from the loopback Next origin. Release A middleware uses `localRedirectBase()` and, on staging, emits the canonical www login URL.

Direct `https://www.celeventic.com/auth/login` is reachable. Unauthenticated `/dashboard` and `/admin` are not a usable login entry on current production.

## Existing-account authentication investigation

Production passwords were not used. No password reset, user recreation, reseed, or live database write.

Isolated copy: `/tmp/a17-auth-compat-20261223/production-copy.db` from hourly backup `production-20261223-100003.db`. Mode `700` lab. Live `production.db` was opened read-only only.

| Check | Evidence | Status |
|---|---|---|
| Production `DATABASE_URL` in `.env` | `file:/home/celeadmin/apps/celeventic-production/prisma/production.db` | **VERIFIED** |
| Live DB identity | 42 migrations; 22 users; integrity ok | **VERIFIED** read-only |
| Isolated copy integrity | SHA-256 `7c117bf58cc2df7dc4147889dd6ffe0765577b7cb0ba72a2e6e6f7ba908c1539` matches sidecar; integrity ok; FK 0; 22 users | **VERIFIED** |
| Roles | `ORGANIZER` 20; `SUPER_ADMIN` 1; `VENDOR` 1 | **VERIFIED** counts only |
| Status | all 22 `ACTIVE`; suspended 0; pending verification 0 | **VERIFIED** |
| Password hashes | 22/22 present; all `$2b$` cost `12`; oauth-only 0 | **VERIFIED** prefixes only; hashes not printed |
| Release A / production `password.ts` | identical SHA-256 `1ec6b5b1e2f0e2bf9eb25efc8cd96869fcacf2bca728f0abc730e34c71f261c4`; bcrypt `$2` verify | **VERIFIED** |
| Wrong-password bcrypt compare on isolated hashes | 22/22 reject a dummy password | **VERIFIED** compatibility of verifier; not a successful login |
| Email normalization | 0 mixed-case emails; 0 duplicate lowercased emails | **VERIFIED** |
| Identifier lookup | email if `@` present, otherwise phone; username is not a login identifier | **VERIFIED** source |
| `NEXTAUTH_SECRET` / `AUTH_SECRET` | both present in production `.env`; values equal; lengths not printed | **VERIFIED** presence/equality only |
| www CSRF / session cookies | `__Host-next-auth.csrf-token`, `__Secure-next-auth.callback-url`; Secure; HttpOnly; SameSite=Lax | **VERIFIED** |
| www providers | credentials + Google; URLs on `https://www.celeventic.com` | **VERIFIED** |
| Dummy credentials POST, unknown identifier | HTTP 401; session remained `{}` | **VERIFIED** production credentials endpoint is alive |
| Production `authLog` | development-only; journal has no `login_attempt` lines | **VERIFIED** observability gap |
| `lastLoginAt` max | `2026-12-09T13:48:13.718Z` (`SUPER_ADMIN`); organizer max `2026-11-21T17:32:55.969Z` | **VERIFIED** timestamps only |
| `sessionInvalidatedAt` | 1 user | **VERIFIED** count only |
| Production signed-in customer login | not executed | **NOT VERIFIED** |
| Production signed-in administrator login | not executed | **NOT VERIFIED** |
| Google OAuth | journal `OAuthCallbackError: client_id is required`; production `.env` has no Google keys | **PARTIAL** separate from credentials; not a Gate A artifact change |
| Password recovery pages | `/auth/forgot-password` and `/auth/reset-password` HTTP 200 | **VERIFIED** pages; email round-trip **NOT VERIFIED** |
| Staging lab login | previously verified on `:3021` with lab accounts only | **VERIFIED** staging; not production |

Release A `auth.ts` SHA-256 matches **production** (`67f09279…`), not current dirty integration HEAD. Credential verification code is the production algorithm. The Gate A auth-origin fix is in Release A middleware, which production currently lacks (`local-callback-origin.ts` absent from the production tree).

Correcting the localhost redirect is necessary for `/dashboard` and `/admin` entry. It is **not** treated as proof that a given existing password will succeed. Signed-in acceptance remains mandatory after any authorized cutover.

## Workstream A recapture 2026-12-23T10:42Z

Privilege correction remains in place. Script pins are unchanged. Failed-attempt directories remain preserved. Isolated Release A was booted against a production **copy** on `:3039`, then stopped. Live `production.db` was not written.

| Check | Evidence | Status |
|---|---|---|
| Live DB | `users` 22; 42 migrations; integrity ok; `lastLoginAt` max still `2026-12-09T13:48:13.718Z` | **VERIFIED** read-only |
| Roles / status | `SUPER_ADMIN` 1; `ORGANIZER` 20; `VENDOR` 1; all `ACTIVE` | **VERIFIED** |
| Hashes | 22/22 `$2b$12`; dummy password rejected 22/22 on the copy | **VERIFIED** |
| Source demo passwords vs current hashes | platform accounts present; source demo passwords do **not** match current hashes | **VERIFIED**; passwords were not reset |
| `auth.ts` / `password.ts` / `login-diagnostics.ts` | production and Release A SHA-256 identical | **VERIFIED** |
| `FORCE_RESET_ADMIN_PASSWORD` | systemd and `.env` false | **VERIFIED** |
| www CSRF / cookies | `__Host-next-auth.csrf-token`, `__Secure-next-auth.callback-url` | **VERIFIED** |
| www credentials callback, unknown identifier | HTTP 401; session `{}` | **VERIFIED** |
| www credentials callback, existing admin identifier, wrong password | HTTP 401; session `{}`; `lastLoginAt` unchanged | **VERIFIED** |
| Isolated Release A `:3039` against production copy | health `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_`; login 200; dummy and wrong platform passwords 401; session `{}` | **VERIFIED** isolated |
| Isolated `:3039` with www forwarded headers | `/dashboard` and `/admin` 307 to `https://www.celeventic.com/auth/login` | **VERIFIED** isolated |
| nginx `X-Forwarded-Host` | `proxy_set_header X-Forwarded-Host $host` | **VERIFIED**; public clients cannot keep a forged forwarded host |
| Production signed-in customer/admin login | existing plaintext passwords are not available to engineering | **NOT VERIFIED** |
| Google OAuth | no `GOOGLE_CLIENT_ID` in production `.env` | **PARTIAL** separate from credentials |

Evidence lab: `/tmp/a17-workstream-a-auth-20261223T1039Z/`. Isolated `:3039` is stopped.

Direct `https://www.celeventic.com/auth/login` can reach the credentials provider today. Unauthenticated `/dashboard` and `/admin` still redirect to localhost. A successful credentials POST has not been proven with existing customer or administrator passwords.

`lastLoginAt` has not moved since 2026-12-09. That is consistent with users being unable to complete a fresh credentials login through the broken dashboard/admin entry, and with 30-day JWT sessions. It is not independent proof of hash failure: the verifier accepts `$2b$12` hashes, and the credentials callback returns 401 rather than 500.

## Fresh database backup

| Item | Evidence | Status |
|---|---|---|
| Latest hourly backup | `production-20261223-100003.db` | **VERIFIED** 10:42Z |
| SHA-256 | `7c117bf58cc2df7dc4147889dd6ffe0765577b7cb0ba72a2e6e6f7ba908c1539` matches sidecar | **VERIFIED** |
| Size / mtime | 19726336 / `2026-12-23T10:00:03Z` | **VERIFIED** |
| Integrity / FK / migrations / users | ok / 0 / 42 / 22 | **VERIFIED** |
| Age at 10:42Z | ~42 minutes; cutover requires age &lt; 3 hours | recheck immediately before cutover |
| Age-out | this backup ages past 3 hours after `2026-12-23T13:00:03Z` unless a newer hourly exists | |

Do not restore this backup onto production.

## Exact founder commands

Founder TTY execution is required. This package does not start production cutover by itself.

### 1. Reconfirm pins and rehearsal

```bash
cd /home/celeadmin/apps/celeventic-integration
sha256sum docs/engineering/assignment-15/gate-a-cutover.sh \
  docs/engineering/assignment-15/gate-a-rollback.sh \
  docs/engineering/assignment-15/gate-a-lib.sh \
  docs/engineering/assignment-15/gate-a-safety-tests.sh \
  docs/engineering/assignment-15/gate-a-preserve-rehearsal.sh
# expect:
# 56a048c9e601800020cbf51e08e90229dbd3bd91dbda03250881a1152f92742e  gate-a-cutover.sh
# a054a5926f684c37de31eafe38c95551dfd4b968c216b7c4f9628716ec0eb753  gate-a-rollback.sh
# f0d7b70bba0a2db695af261af51b8df424c82bef87c82d820e0eede4c08ff31a  gate-a-lib.sh
# 1905f98d28eb3502b66c64f12e24a4f7887ba123b60559fa3ca2d4c826331331  gate-a-safety-tests.sh
# d8ab8fdaca9bf575828b56986e5a55e6b65a701f11eacf4054d2a50bf50c9ef0  gate-a-preserve-rehearsal.sh
bash docs/engineering/assignment-15/gate-a-preserve-rehearsal.sh
bash docs/engineering/assignment-15/gate-a-safety-tests.sh
```

### 2. Corrected cutover (TTY + sudo)

```bash
cd /home/celeadmin/apps/celeventic-integration
# Recheck immediately before cutover:
# - production still 998b841 / GeUDPVA1srqOZmr7GsAjB
# - preview still c1e88f98 / nJPaPoDUN1DI9keYa-RsZ
# - staging still c1c5b0f6 / UmflPCxFWV_iMjl7_kGb_
# - latest /var/backups/celeventic/database/production-*.db younger than 3 hours
# - dest / drop-in / overlay still absent
# - artifact SHA-256 still 959cc7e60f021a6c70047e729d0ba926ac83a1c7cd2e9cd23342d939949c4fc1
CELEVENTIC_FOUNDER_AUTHORIZE_GATE_A=1 bash docs/engineering/assignment-15/gate-a-cutover.sh 2>&1 | tee /tmp/gate-a-cutover-founder.log
```

Expect preserve to print `systemd_preserve_ok`. Then extract, map uploads, install drop-in, switch `:3001`. Success prints `MACHINE_CHECKS_PASS`. Failure after switch auto-rolls back. Database is not restored.

### 3. Rollback

```bash
cd /home/celeadmin/apps/celeventic-integration
CELEVENTIC_FOUNDER_AUTHORIZE_GATE_A_ROLLBACK=1 bash docs/engineering/assignment-15/gate-a-rollback.sh
```

## Renewed authorization text

Previous 09:26Z authorization is superseded. Use this text only if the founder accepts the new pins:

```text
I authorize Gate A production cutover of Release A
commit c1c5b0f62091457156807c9d200b653ad54be973
BUILD_ID UmflPCxFWV_iMjl7_kGb_
onto 127.0.0.1:3001 only,
using corrected scripts:
gate-a-cutover.sh 56a048c9e601800020cbf51e08e90229dbd3bd91dbda03250881a1152f92742e
gate-a-rollback.sh a054a5926f684c37de31eafe38c95551dfd4b968c216b7c4f9628716ec0eb753
gate-a-lib.sh f0d7b70bba0a2db695af261af51b8df424c82bef87c82d820e0eede4c08ff31a
Keep preview on c1e88f98.
Do not migrate the production schema.
Do not restore an older database.
If SSH drops after a successful switch to healthy Release A
c1c5b0f6 / UmflPCxFWV_iMjl7_kGb_ with the Gate A drop-in present,
do not roll back merely because production is no longer 998b841.
Rollback immediately if post-cutover auth origin, health, or existing-account login checks fail.
```

## Live acceptance after authorized cutover

Execute only after renewed authorization and `MACHINE_CHECKS_PASS`. Homepage 200 is insufficient.

1. `:3001` health is `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_`.
2. www `/dashboard` and `/admin` 307 to `https://www.celeventic.com/auth/login`, never localhost.
3. Hostile `X-Forwarded-Host: evil.example` against `https://www.celeventic.com` stays on www. Nginx overwrites that header with `$host`.
4. Existing customer signs in with existing credentials, opens `/dashboard`, refresh keeps the session, logout, login again.
5. Existing administrator signs in and opens `/admin`.
6. Password recovery pages still 200; do not reset production passwords as a test.
7. `public-link-regression.sh` on www: invitation, CeleYou, NFC, guest QR, `/uploads/` remain PASS.
8. Preview and worker unchanged. Uploads count unchanged. Database not restored.
9. Monitor at least 15 minutes. Roll back on any failed mandatory check.

Until steps 4–5 succeed, production authentication acceptance is **NOT VERIFIED**.

## SSH recovery

If SSH drops: reconnect, do not restore a database, check health, `celeventic.service`, and whether `gate-a-release-a.conf` exists.

1. Unhealthy identity that is neither original nor healthy Release A → rollback.
2. Healthy Release A with Gate A drop-in → do not roll back merely because commit is not `998b841`.
3. Original production healthy and drop-in absent → remove only unused extract/overlay files. Keep both failed-attempt preserve directories.

## Remaining blockers

1. Renewed founder authorization naming the **new** script pins. Previous authorization is void for these scripts.
2. Founder TTY `sudo` for cutover `systemctl` and drop-in install. Preserve itself no longer needs `sudo cp`.
3. Recheck hourly backup age immediately before cutover.
4. Production signed-in login remains unverified until post-cutover founder smoke.

**Does not authorize cutover:** this technical GO, staging login, dummy 401, or a green harness.

Release B / Gate B remain closed and independent. This pass did not modify the Release B worktree.
