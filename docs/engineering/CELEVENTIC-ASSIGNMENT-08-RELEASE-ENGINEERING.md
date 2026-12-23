# CELEVENTIC Assignment 08 — Production Recovery and Commercial Release Engineering

**Parent:** Aura Group Innovative  
**Captured at:** 2026-12-18T19:50Z  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**Source checkpoint at start:** `549ab1fb1a40163fde991fc1ed12164ca6fc334e`  
**Production BUILD:** `GeUDPVA1srqOZmr7GsAjB` · commit `998b84157e11` · left undisturbed  
**Integration preview BUILD:** `je9djNHTy7CCdxEHKfR0Q` · older than this HEAD  
**Commercial availability:** none  

This assignment did not restart earlier programs and did not deploy production.

Evidence directory: `artifacts/assignment-08-release-engineering/`

---

## Priority 01 — Live customer-access incident

**Status:** root cause **VERIFIED** by read-only inspection. Hotfix **IMPLEMENTED — VERIFICATION PENDING**. Production correction **BLOCKED** pending release authorization.

Unsigned live routes do **not** return HTTP 500 from Next. They return **307** to `https://localhost:3001/api/auth/signin?...`.

| Route | Live result |
|---|---|
| `/dashboard` | 307 → `https://localhost:3001/api/auth/signin?callbackUrl=%2Fdashboard` |
| `/dashboard/messages` | 307 → localhost sign-in |
| `/dashboard/celepay` | 307 → localhost sign-in |
| `/dashboard/celeid/celepalm` | 307 → localhost sign-in |
| `/auth/login` | 200 |
| `/api/health` | 200, production BUILD |

Following that Location fails TLS (`wrong version number`) because `:3001` is HTTP. Fetch tools that follow redirects can report that failure as HTTP 500. The earlier localhost redirect and the later “500” reports are the same defect.

### Root cause

1. Production runs commit `998b841`. Its middleware lets next-auth `authorized()` return false for unsigned `/dashboard`.
2. next-auth then builds the sign-in URL from the request origin. Next is bound to `127.0.0.1` and rewrites that host to `localhost`.
3. nginx correctly sends `Host`, `X-Forwarded-Host`, and `X-Forwarded-Proto: https`. The Location therefore becomes `https://localhost:3001/api/auth/signin`.
4. Production `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` are already `https://www.celeventic.com`. Changing those values is not the missing fix on this BUILD.
5. Integration source already rebuilds unsigned redirects through `localRedirectBase` to `/auth/login`. That source is **not** on production BUILD `GeUDPVA1srqOZmr7GsAjB`.

nginx access logs were not readable. Production stdout is a socket; no application log file was available.

### Smallest safe hotfix

Prepared from the exact production checkpoint, without CeleMe/CelePay/CelePalm/landing/icon/avatar/ticketing changes:

- `artifacts/assignment-08-release-engineering/hotfix/middleware.production-checkpoint.ts`
- `artifacts/assignment-08-release-engineering/hotfix/local-callback-origin.production-checkpoint.ts`

The hotfix keeps production onboarding rules, sends unsigned protected routes to `/auth/login`, and builds Location from the canonical HTTPS origin behind nginx. It is **not** applied to `/home/celeadmin/apps/celeventic-production` and production was **not** restarted.

Acceptance still required after an authorized production release: unsigned protected routes → `https://www.celeventic.com/auth/login`, no localhost, no 500, signed-in users reach authorized destinations, invalid sessions fail closed, unauthorized roles refused, invitation and ticketing journeys remain functional.

Current-source unit tests for `localRedirectBase`: 11/11 pass.

---

## Priority 02 — Repository recovery

**Status:** **PARTIAL**. Existing key inspected. GitHub authentication failed. Push not attempted.

| Item | Result |
|---|---|
| Key | `~/.ssh/id_ed25519_github_celeventic` |
| Fingerprint | `SHA256:04pwmeAWJFmNEE0Zypo6+jtZOA/LvcWaihmseSxKvuE` |
| Comment | `celeventic-hetzner-dev` |
| Replacement key | not generated |
| `ssh -T git@github.com` | `Permission denied (publickey)` |
| Fetch | not possible |
| Remote branch verification | blocked until founder adds this public key |
| Local outgoing range vs stale origin | 26 commits, `2003682b` … `549ab1fb` |
| Files touched | 190 |
| Files deleted in range | 0 |
| Oversized artifact | `design/ticketing-creative/references/warner-concert-tickets-mockup.png` (3,034,966 bytes) in `87fcafe3` |
| Secret scan | two MemoryBook **test** fixtures use `quiet-room`; no private keys, live DB URLs, or customer exports found |
| Push / force-push / history rewrite | not done |

Founder assistance required: authorize the existing public key on `AURAKU/CELEVENTIC`. After that, fetch, re-verify ancestry, and re-inspect the true outgoing range before any push authorization.

Assignment 08 working-tree changes after `549ab1fb` are uncommitted and are not in that outgoing range.

---

## Priority 03 — Reproducible builds

**Status:** host build **BLOCKED** by the memory gate. CI workflow reviewed and extended. CI was **not** executed on GitHub because push is unauthorized.

Host: Linux x86_64, Node `v24.23.0`. Memory gate: available ≈ 12378 MiB, swap used 2230 MiB > 2048. `CELEVENTIC_SKIP_MEMORY_CHECK` was not used. No local Next build was started.

`.github/workflows/ci.yml`:

- Node 24.23.0, `npm ci`, Prisma validate/generate
- disposable `prisma/ci.db`
- placeholder `NEXTAUTH_SECRET`, localhost `NEXTAUTH_URL`
- typecheck, lint, gifts, integrity, admission, isolated sqlite acceptance
- `next build` into `.next-verify`
- **added this pass:** `test:auth`, `test:app-url`, inbox/call/palm adapter tests

CI does **not** receive production secrets. A successful GitHub compilation is **not** automatically a production artifact. Production is also Linux x64 / Next 15.5.29, but a candidate still needs checksum, BUILD_ID, native-module, and runtime acceptance on the target host.

Alternative while this host refuses: GitHub Actions after authenticated push, then copy a checksummed artifact to an isolated preview directory. Do not promote an older BUILD_ID.

---

## Priority 04 — Fresh integration release candidate

**Status:** **BLOCKED**. Memory gate refused compilation. Preview `:3000` was left on BUILD `je9djNHTy7CCdxEHKfR0Q`. Production was not interrupted.

Recorded identities:

- Source HEAD still `549ab1fb` plus uncommitted Assignment 08 work
- `package-lock.json` sha256 `ad6c7640be6021a7c405c17f4ebe4665fe803a56abd17e14ac9f67aaa17a27ef`
- No new BUILD_ID
- No new artifact checksum

---

## Priority 05 — CeleMe first commercial release

**Status:** source messaging **VERIFIED IN ISOLATION**. Signed-in browser acceptance on this HEAD **BLOCKED** (no fresh preview BUILD). Calling remains disabled for a first messaging release.

Inbox construction no longer loads 500 recent messages. `queryInboxThreadPage` selects latest threads in SQL, pages in the database, and searches with indexed participant queries. Additive indexes `senderId+createdAt` and `recipientId+createdAt` were applied to the integration SQLite file only.

Evidence:

- 24 older conversations remain listed after a 520-message flood in one thread
- search returns only conversations the actor belongs to
- synthetic-account messaging, group reads, and two-party tests passed
- inbox page pair completed in 337 ms on the representative flood fixture

Calling stays off unless media acceptance has passed. This pass does not delay messaging for TURN/SFU.

Signed-in browser coverage for attachments, notifications, mobile, and EN/FR/zh remains pending a HEAD preview.

---

## Priority 06 — CeleMe calling infrastructure

**Status:** comparison recorded. Calls **not operational**. No purchase.

| Option | Fit | Notes |
|---|---|---|
| Existing signaling + self-hosted coturn | Best first 1:1 path | Reuses current signaling. Needs TURN REST secret, TLS, and ops. |
| Managed TURN | Faster ops | Provider dependency and recurring cost. Still need short-lived credentials. |
| LiveKit managed | Best group path | SFU, rooms, mobile SDKs. Highest provider dependency. |
| LiveKit self-hosted | Group without SaaS | Higher operational load on this host. |
| Other SFU (mediasoup/Janus) | Possible | More custom integration than LiveKit for this product. |

Decision for later founder approval: keep current signaling; add coturn or managed TURN with **short-lived REST credentials**; add an SFU only for group media. Long-lived `CELEME_TURN_CREDENTIAL` values are no longer copied to browsers. `mediaConnected` stays false until two devices exchange media across separate networks.

---

## Priority 07 — CelePay financial acceptance

**Status:** isolated ledger **VERIFIED IN ISOLATION**. Signed-in browser wallet journey **BLOCKED** without a HEAD preview. Live flags remain off. Production was not connected to the sandbox.

Re-run this pass:

- PostgreSQL 16 acceptance **30/30**
- sandbox settlement **1/1** (PIN, request, invoice, receipt, duplicate refusal, reversal)

Paystack sandbox procedure: `docs/engineering/CELEPAY-PAYSTACK-SANDBOX-PROCEDURE.md`  
Production database spec: `docs/engineering/CELEWALLET-PRODUCTION-DATABASE-SPEC.md`  
Provider keys remain empty. Hosted Paystack checkout was not executed.

---

## Priority 08 — CelePalm hardware readiness

**Status:** software lifecycle preserved. Hardware **BLOCKED — EXTERNAL DEPENDENCY**. Matching and biometric payment authorization stay off.

- Procurement spec updated to point at the questionnaire and adapter
- Supplier questionnaire: `docs/engineering/CELEPALM-SUPPLIER-QUESTIONNAIRE.md`
- Synthetic adapter harness: `src/lib/celepalm/hardware-adapter.ts` (3/3 refuse tests)
- Lifecycle synthetic acceptance still passes

---

## Priority 09 — Commercial readiness record correction

**Status:** existing registry and product records updated. No competing registry. No completion percentages.

Corrected stale statements:

- CeleWallet PostgreSQL is reachable on isolated `55432`
- Call history is implemented in source
- CelePalm software enrollment/device lifecycle exists

Distinctions remain: source ≠ isolated DB ≠ browser ≠ physical device ≠ provider ≠ production.

---

## Priority 10 — Production operations

**Status:** probe script prepared. Alerting is not running as a production service.

`scripts/assignment-08-public-probes.sh` checks homepage, login, protected redirects, discover, invite miss, guest ticket page, demo CeleYou card, and health. It does not sign in, pay, or read private data.

Live findings from that script: health/login/discover 200; unsigned dashboard 307 to localhost; `/tickets/guest` 404 on production BUILD and 200 on preview; demo CeleYou routes 307 to `/digital-cards`.

Rollback for Release A: keep the current production BUILD directory and process; restore the previous `.next` and restart only after authorized rollback. Do not use the sandbox wallet database.

---

## Priority 11 — Independent release sequence

| Release | Scope | Flag / gate | Rollback |
|---|---|---|---|
| A | Production auth redirects | authorized hotfix deploy | restore previous production BUILD |
| B | CeleMe messaging | `celemeBranding`; calls off | disable messaging flag / previous preview |
| C | CeleMe calls | `CELEME_CALLS_ENABLED` after media acceptance | set flag false |
| D | CelePay merchant sandbox then approved collections | `liveMerchantCollections` stays off until approval | disable collections |
| E | Additional authorized CelePay services | live wallet/transfer/rails flags | disable live flags |
| F | CelePalm identity/access | matcher remains unconfigured until hardware | keep matcher unconfigured |
| G | Biometric payment authorization | separate financial + biometric approval | refuse palm debit; PIN remains |

Incomplete capabilities stay off.

---

## Founder decision register

1. Authorize Release A hotfix build and production deploy, or keep production unchanged.
2. Add the existing GitHub public key; do not replace it unless that key is compromised.
3. After fetch, authorize or refuse the exact outgoing commit range.
4. Provide a build environment that respects the memory gate, or wait until swap is ≤ 2048 MiB.
5. Approve CeleMe messaging Release B only after signed-in browser acceptance on a HEAD preview.
6. Choose TURN: self-hosted coturn or managed TURN. No purchase yet.
7. Choose whether group calling waits for LiveKit or another SFU.
8. Provide Paystack **test** keys for integration only.
9. Approve a separate production CeleWallet database; never the sandbox.
10. Approve CelePalm supplier outreach; no purchase yet.
11. Keep live financial flags and biometric matching off.

---

## 17-point completion report

1. **Service reviewed:** production authentication access, then independently achievable CeleMe/CelePay/CelePalm release engineering.  
2. **Working functionality preserved:** production `:3001` and preview `:3000` left running.  
3. **Duplicate functionality consolidated:** inbox paging moved onto one SQL query path.  
4. **Functionality improved:** unsigned-login hotfix prepared; inbox no longer drops threads outside 500 messages; TURN secrets withheld from browsers.  
5. **New functionality:** synthetic CelePalm adapter harness; public probe script.  
6. **Admin controls:** commercial registry remains least-privilege; no new unrestricted admin views.  
7. **Guide:** existing CeleMe/CelePalm Guide copy already states calling and matching limits. Catalog files with unrelated WIP were left untouched.  
8–10. **EN / zh / FR:** no new customer UI strings in this pass.  
11. **Security:** production auth root cause verified; no credentials printed; long-lived TURN secrets withheld.  
12. **Cross-service:** production not pointed at sandbox DB; CelePalm still cannot debit CelePay.  
13. **Browser:** live unsigned redirects measured. Signed-in HEAD browser acceptance not run.  
14. **Performance:** inbox flood fixture 337 ms for two pages.  
15. **Screenshots:** not required for the redirect incident; HTTP evidence stored.  
16. **Commit / preview:** HEAD `549ab1fb`; preview `je9djNHTy7CCdxEHKfR0Q`; production `GeUDPVA1srqOZmr7GsAjB`.  
17. **Remaining blockers:** production hotfix deploy authorization; GitHub SSH; memory gate; HEAD preview; TURN/SFU; Paystack test keys; CelePalm hardware; live-money and biometric approvals.

---

## Release A candidate status (2026-12-18T20:10Z)

Founder authorized candidate preparation only. Production was **not** deployed.

- Isolated worktree: `/home/celeadmin/apps/celeventic-release-a-998b841` at `998b84157e110792693b12e3f72f402127d695ec`
- Files changed vs production checkpoint: `src/middleware.ts`, `src/lib/auth/local-callback-origin.ts`
- Memory gate **REFUSE** (swap 2201 MiB > 2048). Local compile skipped. GitHub Actions unavailable (`Permission denied (publickey)`).
- Candidate BUILD: **none**
- Unit/source acceptance ran. Candidate browser acceptance **BLOCKED** without a BUILD.
- Production BUILD backup: `/home/celeadmin/backups/celeventic-release-a-GeUDPVA1srqOZmr7GsAjB/.next`
- Production `:3001` BUILD `GeUDPVA1srqOZmr7GsAjB` and preview `:3000` BUILD `je9djNHTy7CCdxEHKfR0Q` left running.

Evidence: `artifacts/assignment-08-release-engineering/release-a-candidate/`
