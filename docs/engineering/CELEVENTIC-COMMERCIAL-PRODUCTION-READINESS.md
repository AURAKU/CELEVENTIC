# CELEVENTIC — Commercial Production Readiness

**Parent company:** Aura Group Innovative (AGI)  
**Products:** CelePalm · CelePay · CeleMe  
**Target live domain:** www.celeventic.com  
**Captured at:** 2026-12-18T16:32Z  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**Git checkpoint:** `9000d8dfb0d06dfe23916b9adc5a94faaf3122f4` plus uncommitted source listed in `artifacts/commercial-production-readiness/working-tree.txt`  
**Preview:** port 3000, BUILD_ID `je9djNHTy7CCdxEHKfR0Q` — older than this source  
**Production:** port 3001 and www.celeventic.com, BUILD_ID `GeUDPVA1srqOZmr7GsAjB`, commit `998b84157e11` — left undisturbed  

This program prepares commercial operation. It does not authorize unfinished production deployment.

Statuses used here: **NOT IMPLEMENTED** · **PARTIAL** · **IMPLEMENTED — VERIFICATION PENDING** · **VERIFIED IN ISOLATION** · **VERIFIED IN INTEGRATION** · **BLOCKED — EXTERNAL DEPENDENCY** · **RELEASE CANDIDATE** · **PRODUCTION VERIFIED**.

No feature is marked commercially available. No release-candidate identity exists. Completion percentages are not used.

Authoritative feature rows: `src/lib/commercial/readiness-registry.ts` and `artifacts/commercial-production-readiness/feature-readiness-registry.json`.  
Founder dashboard source: `/admin/commercial-readiness` and `GET /api/admin/commercial-readiness`. The running preview BUILD does not include that API (`404`).

---

## 1. Verified baseline (this pass)

| Check | Result |
|---|---|
| Branch / HEAD | `integration/post-hetzner-migration` @ `9000d8df`, 18 commits ahead of origin |
| Working tree | Dirty. 60 modified tracked paths and 134 untracked paths at classification time. Unrelated WIP preserved. |
| Memory gate | **REFUSE**. available ≈ 12.7–12.9 GiB; swap used 2303–2434 MiB against max 2048 MiB. Compilation was not attempted. `CELEVENTIC_SKIP_MEMORY_CHECK` was not used. |
| Preview `:3000` | Health 200, BUILD `je9djNHTy7CCdxEHKfR0Q` |
| Production `:3001` | Health 200, BUILD `GeUDPVA1srqOZmr7GsAjB`, commit `998b84157e11` |
| Live HTTPS health | `https://www.celeventic.com/api/health` 200, same production BUILD |
| Integration DB | SQLite `prisma/integration-test.db` |
| CeleWallet URL | `postgresql://…@127.0.0.1:1/…` — unreachable |
| Isolated wallet port 55432 | Closed |
| Host Postgres 5432 | Open. **Not used** as the CeleWallet ledger |
| PostgreSQL 16 binaries | Absent (`initdb` / Homebrew path missing) |
| Docker | Client present; engine access failed |
| Redis 6379 | `PING` → `PONG` |
| Paystack / Stripe keys | Empty |
| TURN / SFU / `CELEME_CALLS_ENABLED` | Unset |
| GitHub SSH | `Permission denied (publickey)` |
| Lockfile | Present. Node `v24.23.0`. Full `npm ci` was not re-run this pass |
| CI | `.github/workflows/ci.yml` exists (validate, generate, typecheck, lint, selected tests, isolated build) |

Isolated TypeScript check of `src/` via `artifacts/typecheck.tsconfig.json` exited 0. The package `typecheck` script against the full tsconfig, which includes leftover `.next-*` type trees, exhausted a 4096 MiB heap and was not retried as a Next compilation.

Unit tests for the three products, Guide completeness, and new commercial controls: **82/82 pass**, plus follow-up call-capability, permissions-policy, and auth-redirect tests.

---

## 2. Dashboard counts (derived from registry rows)

| Product | Scoped | Implemented | Verified | Commercially available | Blocked | Release candidate | Production readiness |
|---|---|---|---|---|---|---|---|
| CeleMe | 17 | 12 | 5 | 0 | 1 | none | not ready |
| CelePay | 10 | 1 | 1 | 0 | 8 | none | not ready |
| CelePalm | 8 | 2 | 6 | 0 | 2 | none | not ready |

“Implemented” counts rows whose implementation status is implemented, verified, release candidate, or production verified. “Verified” counts verification status in isolation, integration, release candidate, or production verified. Several verified rows are verified refusals (calls unavailable, matcher unconfigured), not commercial availability.

---

## 3. Independently completed work this pass

- CeleMe forwarding API, UI, EN/FR/zh labels, additive `forwardedFromMessageId` on integration SQLite only.
- Send and forward rate limits.
- Honest call capability: available only when `CELEME_CALLS_ENABLED=true` **and** TURN **and** SFU are set. Default POST remains 501. Signaling is not a connected call. End-to-end encryption is not claimed.
- Call signaling, when eventually enabled, requires the recipient to belong to the conversation.
- CelePay draft share into CeleMe. Sharing writes a chat row only. `journalWritten`, `moneyMoved`, and `providerCalled` stay false.
- Source `Permissions-Policy` now allows `microphone=(self)` so voice notes can request the microphone after a future approved build. Running preview and production still send `microphone=()`.
- Admin commercial-readiness desk with pagination and least privilege: no private message bodies, biometric templates, or financial secrets.
- Isolated SQLite backup/restore of `prisma/integration-test.db` — integrity `ok`, production untouched.
- PostgreSQL helper now searches Linux PG 16/17 paths before the Homebrew path. Binaries are still absent, so isolated 55432 remains down.

Calling, live money, and genuine palm matching were not simulated.

---

## 4. Infrastructure

| Dependency | Status | Evidence |
|---|---|---|
| Secure repository synchronization | **BLOCKED — EXTERNAL DEPENDENCY** | GitHub SSH publickey denied. No push was attempted. |
| Working-tree classification | **VERIFIED IN ISOLATION** | `working-tree.txt`, `working-tree-classification.txt` |
| Content-level secret inspection | **VERIFIED IN ISOLATION** | 3983 files scanned. Values not recorded. `.env` present and gitignored. One synthetic PEM fixture in a diagnostics test. Generic assignment hits are mostly tests/scripts; qualified review still required. |
| Reproducible dependency install | **IMPLEMENTED — VERIFICATION PENDING** | Lockfile present. `npm ci` not re-executed. |
| Reliable compilation | **BLOCKED — EXTERNAL DEPENDENCY** | Memory gate refuses while swap > 2048 MiB. |
| Isolated integration SQLite | **VERIFIED IN ISOLATION** | Integration `DATABASE_URL` is the integration file DB. Additive forward column applied there only. |
| CeleWallet PostgreSQL | **VERIFIED IN ISOLATION** | Assignment 08: isolated PG 16 on 55432. Earlier port-1 statement is stale. Production is not connected to the sandbox. Host 5432 unused. |
| Background jobs | **PARTIAL** | `src/lib/queue.ts` and inline queue kick exist. Worker liveness was not accepted this pass. |
| Real-time communication | **PARTIAL** | Redis PONG. SSE route exists. Multi-client acceptance not run. |
| Media storage | **PARTIAL** | Private media upload route exists. `storage/private-media` was absent at probe time. |
| Monitoring | **PARTIAL** | `/api/health` works on preview, `:3001`, and live HTTPS. Alerting not accepted. |
| Backup and restoration | **VERIFIED IN ISOLATION** (SQLite integration file) | `sqlite-backup-restore.json`. Production backups were not rewritten. |
| Secure environment configuration | **PARTIAL** | Secrets stay in `.env`. Live auth redirect is wrong on the current production BUILD (see §8). |
| HTTPS compatibility | **PARTIAL** | Live health is HTTPS 200. Unauthenticated dashboard redirect on the live BUILD points at `https://localhost:3001/...`. |
| Release and rollback | **IMPLEMENTED — VERIFICATION PENDING** | Procedure documented in artifacts. No production deploy was executed. |

CI can build on GitHub-hosted runners. This host cannot currently produce a fresh integration BUILD without violating the memory gate.

---

## 5. Release stages

Each product progresses independently.

| Stage | CeleMe | CelePay | CelePalm |
|---|---|---|---|
| A Source implementation | Partial. Messaging, forwarding, and call history exist in source. Media calls incomplete. | Partial. Isolated ledger I/O works. Live money off. | Partial. Software lifecycle exists. Matching and hardware incomplete. |
| B Isolated automated acceptance | Partial. Unit/source tests passed. | Partial. Intent and honesty tests passed. Ledger concurrency not run. | Partial. Consent, matcher refusal, copy tests passed. |
| C Fresh integration build | Blocked by memory gate | Blocked by memory gate | Blocked by memory gate |
| D Signed-in browser acceptance | Not run on this HEAD | Not run on this HEAD | Guest refuse path previously observed on older preview |
| E Physical-device / provider | Not run | Provider keys empty | Hardware not present; genuine collection forbidden |
| F Security / compliance approval | Pending | Pending | Pending |
| G Restricted production pilot | Not authorized | Not authorized | Not authorized |
| H Controlled commercial launch | Not authorized | Not authorized | Not authorized |
| I Post-launch monitoring | Not applicable | Not applicable | Not applicable |

A blocked biometric or financial capability does not freeze independently verified communication work. Incomplete capabilities stay off.

---

## 6. Subscriptions and pricing

Existing invitation packages, entitlements, `/admin/packages`, and `/admin/commerce` remain the commercial engine. No second subscription engine was created. No CeleMe Personal/Premium/Business/Enterprise, CelePay merchant, or CelePalm hardware prices were invented or activated.

---

## 7. Legal and compliance

Qualified legal, regulatory, and compliance review is required before any policy is published as final. Existing `/admin/legal` and `docs/legal/CELEVENTIC_DELETION_POLICY_GAPS.md` show unfinished retention decisions. This pass does not claim Ghanaian financial-regulatory approval, biometric processing approval, or provider-contract completion.

Separate later decisions are required for:

- Payment processing through licensed providers
- Stored-value wallet operations
- Money transmission
- Merchant settlement
- Cross-border financial services
- Biometric enrollment and retention

---

## 8. Live-domain findings (production left unchanged)

- HTTPS health succeeds.
- Unauthenticated `GET /api/messages` and wallet summary return 401.
- Unauthenticated `/dashboard/messages` on the **live production BUILD** redirects to `https://localhost:3001/api/auth/signin?callbackUrl=%2Fdashboard%2Fmessages`. Source middleware already rebuilds login redirects through `localRedirectBase` and unit tests expect `https://www.celeventic.com` behind nginx. Production still runs the older BUILD.
- Live and preview currently send `Permissions-Policy: … microphone=()`. Source is corrected; running builds are not.
- Live `/palm` is 404 on the production BUILD.
- Production invitations, ticketing, and health remained up.

Production deployment requires a separate approved release checkpoint.

---

## 9. Consolidated founder decision request

One request. Nothing below was purchased, deployed, or activated.

| # | Requirement | Reason | Cost | Risk if deferred | Recommended action |
|---|---|---|---|---|---|
| 1 | Reduce swap below 2048 MiB or approve a larger isolated builder | Memory gate refuses Next compilation | Operational time; no purchase requested | HEAD cannot reach preview or Stage C | Free swap / stop unused processes, then run `scripts/celeventic-controlled-integration-build.sh` without skipping the gate |
| 2 | GitHub SSH deploy key for this host | `git fetch`/push cannot authenticate | None beyond key issuance | No off-host sync of this work | Install a read/write deploy key; do not push until you ask |
| 3 | Isolated PostgreSQL 16 on `127.0.0.1:55432` **or** Docker socket access for that sandbox only | CeleWallet ledger acceptance | Local packages or Docker permission; no paid cloud requested | CelePay send/receive/reconcile stays blocked | Install PG 16 locally or grant Docker for an isolated 55432 container. Do not point CeleWallet at host 5432 or production |
| 4 | Point integration `CELEWALLET_DATABASE_URL` at that isolated 55432 sandbox after it exists | Current URL is port 1 | None | Ledger remains unreachable | Update integration env only after 55432 is healthy |
| 5 | Approved TURN + SFU, then `CELEME_CALLS_ENABLED` | Genuine calls | Provider cost unknown until you choose a vendor | Voice/video/group calls stay unavailable | Select a TURN/SFU vendor; keep calls off until two-network device acceptance |
| 6 | Paystack and/or Stripe **sandbox** credentials | Provider acceptance | Provider sandbox accounts | No signed webhook or MoMo/bank sandbox proof | Issue sandbox keys only. Keep live flags off |
| 7 | CelePalm hardware shortlist and privacy approval | Genuine matching needs a certified reader, SDK, PAD, and written privacy approval | Hardware cost unknown until supplier quotes | Matching stays refused | Evaluate suppliers against the hardware spec in the CelePalm release record. Do not collect real palms yet |
| 8 | Regulatory path for stored value, MoMo, settlement | A gateway account is not a full financial licence | Legal/compliance fees unknown | Live money must stay off | Commission qualified Ghanaian financial review before any live flag |
| 9 | Production release checkpoint | Live login redirect and microphone policy are wrong on the current production BUILD; source already contains the login-redirect fix | Deploy window | Live customers hitting dashboard/admin can be sent to localhost | After Stage C–F, approve a production checkpoint that preserves invitations, ticketing, and customer records |
| 10 | Commercial prices | Plans are not configured | Founder pricing | No paid CeleMe/CelePay/CelePalm SKUs | Approve prices before any plan activation |

---

## 10. Remaining acceptance that was not substituted

- Two-device CeleMe messaging, media, and voice notes
- Genuine voice/video calls across networks
- Isolated CelePay funding → transfer → merchant → receipt → refund → reconciliation
- Provider sandbox webhooks
- Physical CelePalm enrollment, match, liveness, revoke
- Signed-in browser journeys on a BUILD of this HEAD
- EN/FR/zh browser verification of the new source

Screenshots of older preview pages are not treated as functional acceptance for this HEAD.

---

## 11. Artifact index

`artifacts/commercial-production-readiness/`

- `feature-readiness-registry.json`
- `unit-tests.txt`
- `tsc.txt`
- `http-probes.txt`
- `live-auth-and-permissions.txt`
- `secret-inspection.txt`
- `sqlite-backup-restore.json`
- `git-checkpoint.txt`
- `working-tree.txt`
- `working-tree-classification.txt`
- `auth-redirect-tests.txt`

Product records: `CELEME-COMMERCIAL-RELEASE.md`, `CELEPAY-COMMERCIAL-RELEASE.md`, `CELEPALM-COMMERCIAL-RELEASE.md`.
