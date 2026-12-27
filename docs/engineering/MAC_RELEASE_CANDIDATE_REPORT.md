# Celeventic Mac release-candidate evidence

Recorded 2026-12-27. Founder authorized controlled candidate commits and CI publication. No production deploy, live database mutation, live payment, live email, or merge.

Production remains **NO-GO**.

## 1. Exact immutable candidate commit

Approved commits A and B are recorded below. Commit C is this documentation update. A consolidated integration candidate that includes later PR and PostgreSQL work is not yet established.

| Item | Value |
|---|---|
| Branch | `local/mac-acceptance-fixes` |
| Base before approved commits | `0fb5b045f960579ab0941c3667ba5bbbf78d729c` |
| Commit A | `be4e50c7b5de49b5d2006635b9eb9e202a13167b` |
| Commit B | `d8e95b1f6a7de6757f8db497092c5b152b4c5954` |
| Preview | `127.0.0.1:3000` |
| PR141 preview | `127.0.0.1:3010` |
| Node | v24.24.0 |
| Candidate SQLite | gitignored local file |
| Redis | loopback `:6380` |
| Payments | sandbox |

The earlier 2,877 / 0 / 2 SQLite result ran against the dirty tree atop `0fb5b045`, not against `0fb5b045` alone.

## 2. Reviewed change inventory

Secret-pattern scan of the 84 dirty tracked and untracked paths: **0 hits**. No `.env`, database, dump, recovery archive, or credential file is in the dirty inventory. Gitignored sensitive files remain present locally and untracked: `.env`, `.env.local`, `prisma/local-dev.db`, `prisma/ci.db`.

Founder approved commits A/B/C. Recovery archives and gitignored local databases were not published.

### Approved commit structure

**Commit A — Darwin build lock, isolated admission, Redis teardown** (build / test infrastructure)

- `package.json`
- `scripts/refresh-isolated-test-dbs.sh`
- `scripts/run-integration-preview.sh`
- `scripts/with-next-build-lock.sh`
- `scripts/lib-exclusive-lock.sh` (untracked)
- `scripts/__tests__/next-build-lock.test.sh` (untracked)
- `scripts/run-admission-passes.sh` (untracked)
- `src/lib/redis.ts`
- `src/lib/celeyou-proximity/__tests__/rate-limit-backend.test.ts`
- `src/lib/digital-business-card/__tests__/username-identity.test.ts`

**Commit B — recovered product, gift-wallet, Guide CTA, catalogue, license, i18n** (product)

Modified:

- `src/app/api/events/[id]/route.ts`
- `src/app/api/events/route.ts`
- `src/app/api/gifts/campaign/[publicToken]/route.ts`
- `src/app/api/gifts/invite-placement/route.ts`
- `src/app/dashboard/events/create/page.tsx`
- `src/app/event-guide/[publicToken]/page.tsx`
- `src/app/gift/[publicToken]/page.tsx`
- `src/app/guide/[slug]/tutorial-client.tsx`
- `src/app/qr/[token]/page.tsx`
- `src/components/brand/brand-motto.tsx`
- `src/components/celeventic-guide/guide-player.tsx`
- `src/components/celeventic-guide/guide-share-bar.tsx`
- `src/components/celeventic-guide/journey-walkthrough-teaser.tsx`
- `src/components/celeventic-guide/motion-walkthrough.tsx`
- `src/components/event-guide/event-guide-experience.tsx`
- `src/components/experience-engine/celeventic-soft-intro.tsx`
- `src/components/experience/envelope-collection-reveal.tsx`
- `src/components/experience/opening-continue.tsx`
- `src/components/guest-portal/hero-layout-views.tsx`
- invitation template and invitation experience components listed in `git diff --name-only`
- `src/components/landing/how-it-works.tsx`
- `src/components/landing/pricing-display.tsx`
- `src/lib/celeventic-guide/__tests__/guide-card-locale.test.ts`
- `src/lib/celeventic-guide/catalog.ts`
- `src/lib/celeventic-guide/guest-article-i18n.ts`
- `src/lib/creators/__tests__/lifecycle.test.ts`
- `src/lib/creators/licenses.ts`
- `src/lib/creators/lifecycle.ts`
- `src/lib/event-guide/__tests__/menu-layout.test.ts`
- `src/lib/event-guide/menu-layout.ts`
- `src/lib/gifts/__tests__/gift-placement.test.ts`
- `src/lib/gifts/gift-placement.ts`
- `src/lib/i18n/extra-translations.ts`
- `src/lib/i18n/zh-messages.ts`
- `src/lib/invitation-templates.ts`
- invitation i18n tests and helpers
- `src/lib/sellers/catalogue.ts`
- `src/services/celeventic-guide/guide.service.ts`
- creator, gift, entitlement, and marketplace services listed in `git diff --name-only`

Untracked product:

- `src/components/event-guide/guide-gift-card.tsx`
- `src/lib/gifts/gift-guest-access.ts`
- `src/lib/gifts/__tests__/gift-guest-access.test.ts`
- `src/lib/invitation-mvp/package-i18n.ts`
- `src/lib/invitation-mvp/__tests__/package-i18n.test.ts`
- `src/lib/packages/package-attach.ts`
- `src/lib/packages/__tests__/package-attach.test.ts`
- `src/lib/creators/__tests__/licenses.test.ts`
- `src/lib/experience-engine/__tests__/soft-intro-i18n.test.ts`

**Commit C — engineering records**

- `docs/engineering/LOCAL_ENGINEERING_EXECUTION_POLICY.md`
- `docs/engineering/MAC_RELEASE_CANDIDATE_REPORT.md`

Generated files, `.next`, SQLite databases, and recovery archives stay out of every proposed commit.

## 3. SQLite and PostgreSQL acceptance

### SQLite

Acknowledged prior `npm run test:all` on this dirty tree: **exit 0**, 2877 pass, 0 fail, 2 skip. CeleYou 371/371. Typecheck, rate-limit, admission, QR, commerce, and Darwin build-lock acceptance previously passed. Those SQLite results were not re-run in this continuation.

### Isolated PostgreSQL 16

Homebrew `postgresql@16` 16.16 was installed. The default Homebrew cluster on port 5432 was **not** started. A disposable cluster was created at `/tmp/celeventic-pg16-ci` and bound exclusively to `127.0.0.1:55432`.

Identity before migrations and tests:

- version: PostgreSQL 16.16
- host/port: `127.0.0.1:55432`
- user: `celewallet_ci`
- databases: `celewallet_ci`, `celewallet_restore_verify_local`, `celeventic_pg_test`, `postgres`
- port 5432 remained free
- no production URL, no production import, no public bind

Environment used:

- `CELEWALLET_DATABASE_URL=postgresql://celewallet_ci:…@127.0.0.1:55432/celewallet_ci`
- `CELEVENTIC_CI_REQUIRE_DISPOSABLE_PG=1`
- `CELEVENTIC_PG_TEST_URL=postgresql://celewallet_ci@127.0.0.1:55432/celeventic_pg_test`

Schema provision: `scripts/ci-provision-disposable-celewallet-pg.mjs` applied `0001_celewallet_double_entry_ledger.sql` and `0002_authorization_binding.sql`. Result `ok: true`.

| Suite | Count | Exit |
|---|---|---|
| disposable PG URL unit tests | 6/6 pass | 0 |
| payment-binding.pg16 | 3/3 pass | 0 |
| `npm run test:celewallet-pg` | 37/37 pass (6 URL + 30 enterprise + 1 settle-intent) | 0 |
| ticket-concurrency.pg with URL set | 3/3 pass | 0 |

CeleWallet enterprise coverage included transaction isolation, concurrent settlement / double-spend, idempotency, ledger balancing, PIN replay, dump/restore, and sandbox settlement consistency.

**Ticket PostgreSQL concurrency is not verified.** `src/services/tickets/__tests__/ticket-concurrency.pg.test.ts` only asserts that `CELEVENTIC_PG_TEST_URL` is set. It does not purchase tickets or post a ledger sale. The product Prisma schema remains SQLite. Real last-unit and duplicate-payment proofs remain the isolated SQLite suites (`ticket-last-unit`, `ticket-ledger`). Those stubs were not rewritten into SQLite simulations labeled as PostgreSQL.

Status: CeleWallet / payment-binding PostgreSQL **VERIFIED** on the disposable loopback cluster. Ticket PostgreSQL concurrency **NOT IMPLEMENTED**.

## 4. Successful production build evidence

No successful production candidate build exists.

Latest memory gate at report time:

```
available=3481 MiB (min 8192) swap_used=11764 MiB (max 2048)
```

The gate refused. It was not skipped.

Host: 16 GiB RAM, 10 CPUs. Swap total grew to 13312 MiB during this continuation.

Process classification:

| Process | Role | Action |
|---|---|---|
| Next `:3000` parent 81226 | Legitimate candidate preview | Left running |
| Next `:3010` parent 84373 | Legitimate PR141 preview | Left running |
| Redis 80197 on `:6380` | Legitimate local limiter | Left running |
| `jobs:worker` / video worker | Legitimate local worker | Left running |
| Disposable Postgres 74314 on `:55432` | Isolated test cluster | Left running |
| Cursor / Grok helpers, Safari, Claude, GitHub Desktop | Unrelated user apps | Not terminated |
| Port 3001 | Cursor Helper, not production Next | Not touched |
| tsx test runners | None idle after suites | n/a |

No abandoned Celeventic compile was found. Stopping only the two Next previews would not bring swap under 2048 MiB while unrelated apps remain. Unrelated applications were not killed. Swap files were not deleted. macOS memory management was not disabled.

The Next `:3000` worker restarted twice under memory pressure (`Server is approaching the used memory threshold`). Authenticated compile load is enough to recycle the preview.

**Safe restart recommendation (requires founder approval):** save all editor work, leave recovery archives untouched, restart the MacBook, then re-check the memory gate before any local production compile. A restart is not authorized by this assignment.

**Immutable GitHub CI build path:** repository `AURAKU/CELEVENTIC` is public. `.github/workflows/ci.yml` already runs `npm run build` on `ubuntu-24.04` with Postgres 16 on 55432, Redis, `NODE_OPTIONS=--max-old-space-size=6144`, and artifact packaging. GitHub documents public `ubuntu-24.04` runners as 4 vCPU / 16 GB RAM. `scripts/with-next-build-lock.sh` skips the local memory gate when `GITHUB_ACTIONS=true`. That CI path can produce an artifact only after founder-approved publication of an exact commit. No CI artifact was produced in this continuation.

Do not return product development to Hetzner.

## 5. GitHub CI results

| PR | Remote head | Local worktree | GitHub CI |
|---|---|---|---|
| [#141](https://github.com/AURAKU/CELEVENTIC/pull/141) | `a745668ce680672b58328e4ce36fd6bf8e2ddda6` | `local/pr-141-acceptance` `55ebad62` ahead 3, plus 12 uncommitted paths | integrity **SUCCESS** on the unpushed-ahead remote head |
| [#142](https://github.com/AURAKU/CELEVENTIC/pull/142) | `6c6b813a4fa1e3adf0cbe0c88b7d047b69e52d99` | `local/pr-142-inventory-fix` `27b7d85a` ahead 1 | integrity **FAILURE**: route inventory census mismatch |
| [#143](https://github.com/AURAKU/CELEVENTIC/pull/143) | `689fd6cb2aa976eef07f0903255df689cfd456fd` | `local/pr-143-inventory-fix` `0b6fb9b0` ahead 1, plus 12 uncommitted paths | integrity **FAILURE**: same inventory mismatch |

GitHub CI still reflects the unpushed remote branches.

Local PR142 / PR143 inventory now contains the four Share IDs that origin lacks:

- `page:/share/palm/[token]`
- `handler:/api/v2/celepalm/share/session`
- `handler:/api/v2/celepalm/share/session/[token]`
- `handler:/api/v2/celepalm/share/verify`

Local PR142: Share tests 10/10, assignment-12b 4/4, route inventory pass.  
Local PR143: Share 10/10, hardware 15/15, assignment-12b 4/4, route inventory pass.  
Local PR141: CeleMarket + hardware 27/27.

Share review: owner session create/list/revoke require authentication. Guest preview and verify are token-bound. Consent, sharing, expiry, attempt limits, revoke, client-claim refusal, and `MATCHER_NOT_CONFIGURED` fail closed. Matching remains unavailable. Inventory `authExpectation` for the two guest API handlers is `authenticated` because every `/api` surface is classified that way; the handlers themselves do not call `getSession()`. That census heuristic is recorded, not silently rewritten.

## 6. Artifact identity and checksum

**NOT IMPLEMENTED** for this candidate. No production build artifact and no checksum exist. Phase 7 remains blocked until founder-approved commits, publication, a successful compile, and CI artifact verification.

## 7. Recovered functionality reconciliation

Original refs and archives were preserved. Stash and Mac checkpoint were not restored into the candidate.

| Item | Classification | Evidence |
|---|---|---|
| Assignment 18E RC from 135 `37c83149` | Already integrated | 0 commits ahead of HEAD |
| Assignment 18E gate-b safety v2 | Sensitive or unsafe to publish; remainder already on newer HEAD | Missing files are cutover / password-recovery scripts and 18E docs. Companion arrival is on HEAD. HEAD is 98 commits ahead of that ref. |
| RC post-135 `fe3999f0` | Already integrated | 0 commits ahead of HEAD |
| Recovered stash `37a87575` | Requires correction | Unique diff weakens phone-normalization assertions in `credentials-login-limit.test.ts`. Do not restore. |
| Original Mac checkpoint `a018c2d1` | Sensitive or unsafe to publish | Adds `CELEVENTIC-infrastructure-guardian` pointer. Directory is absent. |
| Gift-wallet and Event Guide CTA | Ready for integration | Present on the dirty candidate (`guide-gift-card.tsx`, gift guest access, invite placement). Uncommitted. |
| Ticket catalogue improvements | Already integrated | `src/lib/ticketing-studio/catalog/cinema.ts` and sibling catalogues exist on HEAD. Recovered cinema branch is an older unique commit. |
| Venue and seating | Already integrated | `src/lib/venue-seating` exists. HEAD commit message records venue-seating contracts. `/dashboard/seating` returned 200 for an organizer session. |
| Ecosystem intelligence | Intentionally deferred | Recovered intelligent / ecosystem branches add admin CeleAI, CeleFind, ecosystem, CelePocket automation routes that are absent on the candidate. Integrating 100+ files would be feature sprawl and needs a founder-named service review. |
| Responsive design | Intentionally deferred | Recovered `ui/global-responsive-adaptive` adds `responsive-system.css` and enhancer components. Visual identity workstream is not authorized as a mass restore. Current pages remain usable at desktop and 390px catalogue. |
| Infrastructure Guardian | Externally blocked / unsafe | Only a checkpoint gitlink exists. No guardian tree is in the candidate. |
| P0 infra closeout docs | Already integrated | 0 commits ahead of HEAD |

## 8. Authenticated functional acceptance

Unauthorized probes on `:3000`:

- `/dashboard`, `/admin`, `/dashboard/wallet`, `/dashboard/events` → 307 to login
- Organizer `/admin` → login redirect with `admin_forbidden`

Organizer session on `:3000` (local seed account):

- Browser dashboard loaded after login. Pay and Receive remained disabled.
- Slow authenticated fetches returned 200 with real titles for dashboard, events, tickets, gift wallet, QR admission, settings, and privacy center.
- `/dashboard/seating`, wallet, and messages returned 200.
- `/api/events?page=1&limit=5` returned 200 for the organizer session.
- Preview `:3000` recycled under compile memory pressure; later browser navigation required a fresh login.

PR141 `:3010`:

- `/celeyou/shop` 200, zh catalogue rendered, stock honest (`缺货` / `预订` / `已停售`)
- Find My / GPS not advertised
- `/celeyou/shop/checkout` shows empty cart, server-side pricing copy, live wallet collection locked, card/mobile/bank/Alipay/WeChat disabled until merchant integration
- `/celemarket` 200
- Paid fulfillment was not executed

Upload actions, seller admin desks, and full tablet journeys were not completed end-to-end in this continuation after the preview recycles. Status: **PARTIAL**.

## 9. Visual and localization acceptance

- Login SSR with `celeventic_locale`: EN, FR, and zh copy verified.
- Organizer dashboard chrome rendered in French after login; some home cards remained English (`Hi, Demo`, `Pay`, `Receive`). Localization **PARTIAL**.
- Invitation catalogue: 16 wedding templates, 12 per page, page 1 of 2, Next control present. At 390px the first Next click was intercepted by the mobile nav; after scroll-into-view the control focused but the page indicator remained page 1 in that pass. Pagination **PARTIAL**.
- Hardware shop zh names, summaries, stock, and photo-pending honesty verified on `:3010`.
- Premium identity and original product marks were not restyled.

Desktop dashboard and shop were exercised. Tablet checkout rendered at 768px with payment methods disabled. Full EN/FR/zh authenticated matrix was not finished.

## 10. Security and privacy findings

- Dirty inventory contains no credentials, customer records, or database files.
- Disposable Postgres is loopback-only on 55432 with development CI identity `celewallet_ci`.
- Payment-binding replay, PIN lockout, and concurrent token consumption passed.
- CeleWallet LIVE posting remains fail-closed; sandbox and LIVE ledgers cannot mix.
- Organizer cannot enter `/admin`.
- CelePalm Share matching stays fail-closed; biometric payloads are not stored.
- Hardware checkout keeps live collection gated.
- Ticket PG concurrency tests currently over-claim if treated as executed proofs.
- 18E cutover and admin password-recovery scripts remain unpublished.
- Stash phone-normalization change would weaken an existing auth assertion.

No critical unauthorized administrative capability was introduced by this continuation. Uncommitted work remains unpublished.

## 11. Remaining external activation dependencies

- Founder approval to commit and push the dirty candidate and the PR worktree corrections.
- Successful production compile, either after a founder-approved Mac restart that clears the memory/swap gate, or via GitHub CI on an exact published commit.
- Real PostgreSQL ticket-concurrency implementation against a dedicated Celeventic Postgres schema, which does not exist while Prisma remains SQLite.
- Live password-reset email (`RESEND_API_KEY` empty).
- Paid hardware fulfillment, live courier GPS, Find My / Find Hub certification.
- Live payments and live wallet collection.
- GitHub CI green on PR 142/143 after founder-approved push.
- Authenticated seller, hardware-order, and admin journeys still outstanding after preview recycles.

## 12. Backup, restore, reconciliation, and rollback requirements

- Preserve the original recovery archives and `refs/recovered/*`.
- Do not restore stash `37a87575` or Mac checkpoint `a018c2d1` into the candidate.
- CeleWallet dump/restore acceptance passed on the disposable cluster (`test 30`).
- Production SQLite / customer URL preservation cannot be re-verified until an immutable candidate and a reviewed migration plan exist.
- Rollback remains: do not deploy; keep production `:3001` untouched; restore from the preserved recovery archives only under founder direction.
- Disposable local Postgres data lives in `/tmp/celeventic-pg16-ci` and is not a production backup.

## 13. Proposed production cutover procedure

Not authorized. Proposed sequence after founder approval only:

1. Approve the three candidate commits and the PR 141/142/143 publication set.
2. Publish without force-push.
3. Wait for GitHub CI integrity, including production compilation and artifact upload, on the exact SHAs.
4. Record artifact name `integration-build-<sha>` and checksums from `ci-artifacts/build-manifest.json`.
5. Re-run PostgreSQL acceptance against CI disposable Postgres.
6. Confirm customer data and permanent URL preservation.
7. Founder GO / NO-GO.
8. Only then consider a reviewed production cutover. This assignment does not authorize that cutover.

## 14. Final GO or NO-GO verdict

**NO-GO for production.**

Commits A and B are recorded. Disposable PostgreSQL CeleWallet and payment-binding acceptance passed. Production compile, GitHub CI for 142/143, genuine ticket PostgreSQL concurrency, artifact checksum, and full authenticated visual matrix remain incomplete.

### Authorization status

Founder authorized candidate commits A/B/C, candidate branch publication for CI, and the reviewed PR 141/142/143 updates. Merge, production deploy, live payments, stash restoration, force-push, and memory-gate bypass remain unauthorized. Mac restart remains deferred.
