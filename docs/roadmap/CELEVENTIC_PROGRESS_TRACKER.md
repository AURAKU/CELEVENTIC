# Celeventic progress tracker

Updated: 10 Dec 2026 — integration branch. Continue from the commits below. Do not reopen finished product renames.

## Current

Integration HEAD records the local product behavior below. Do not rebuild these surfaces.

- Landing visual refinement is committed. Marketplace, Vendors, and Venues open the marketplace with their filter. CelePay, CelePocket, CeleFind, CeleBusiness, and CeleRewards are account links and no longer say Soon. CeleWallet and CelePalm stay off the public directory. Commit `9686e6e4`. Icon registry `83d52468` stays unmerged until independent visual approval.
- The founder-vision matrix is `docs/roadmap/CELEVENTIC_ECOSYSTEM_REQUIREMENTS_MATRIX.md`. The older trace remains `docs/roadmap/CELEVENTIC_REQUIREMENTS_TRACEABILITY.md`. Do not treat either file as proof that a product is complete.
- CelePocket is the only intelligence product and the personal system for everyday life, work, and business. It does not require an event. Signed-in memory, tasks, and the local calendar work without the preview flag. A due or reminder time writes a private local calendar block. A local command can create a task, complete an owned task, save an explicit memory, or list what is due, and mutations run only when `confirm` is boolean `true`. Conversation, live voice, remote models, and Google or Microsoft stay off. CeleAI ids remain as compatibility. Commit `b8494c4c`, merged as `e79efa7b`.
- CelePay is the fintech product. CeleWallet is its ledger and redirects to `/dashboard/celepay`. A sandbox transfer preview posts a journal only when the environment is sandbox and both `sandboxWallet` and `sandboxInternalTransfers` are on. Otherwise it refuses and does not post. Live-money flags stay off. Commit `88d77f41`, merged as `10762fae`.
- CeleBusiness opens the existing vendor portal. A vendor can mark an owned booking `IN_PROGRESS`. Payroll and merchant collection stay gated.
- CeleRewards stores a non-cash points account that opens at 0. A redemption at zero is saved as `REJECTED` and does not move GHS or post to the CeleWallet journal. There is no earn endpoint.
- CeleFind is part of CeleYou, beside NFC, QR, and CelePalm. The dedicated dashboard remains `/dashboard/celefind` and the You hub links it. A signed-in owner can mark their own card `MISSING` or later `RECOVERED`. Device classes include a standard passive card and unverified premium trackers. GPS, Bluetooth, Find My, and Find Hub stay unsupported until certified hardware is connected. No location is fabricated. Commit `453f9cfa`.
- CelePalm is a gated CeleYou biometric beside NFC and QR. A signed-in user can accept or withdraw consent policy `celepalm-consent-2026-12-07-draft`. Synthetic capture stays `refused` and stores no image, template, or camera frame. Enrollment flags stay default off. Commit `d313119b`, merged as `407f4e79`.
- CelePass reads the admission already stored on a ticket the user owns. It does not mint a QR secret. Seat holds already expire. Commit `1abe4525`.

The CeleRewards and CeleFind migrations are in the repo and have not been applied to production.

## Checkpoint

Working tree: `feature/celeventic-unified-ecosystem`. Live Hostinger remains `main` @ `998b8415`.

## UX-1 status (2026-12-05)

- **UX-1A / UX-1B:** Discovery deliverables committed in `docs/architecture/UX1_UNIFIED_SUPER_APP_EXPERIENCE_TRANSFORMATION.md` + `CEL-UX1-*` RTM rows.
- **Stopped** at approval gate — no UX-1C implementation, no deploy, no flag flips, no live money.
- **Blocked for visual lock:** owner must resend original Alipay / inspiration screenshots (not in repo).
- Parallel: AWS-1 / MOB-1 remain separate tracks; neither replaces UX-1.

## Legacy checkpoint note

Historical V2.3 quality gates (TypeScript 70→0, ESLint 11→0, build suppressions removed) retained below for continuity.

## Completed this V2.1 batch

- GET `/api/events/[id]` no longer returns guests, invitation `uniqueLink`, or ticket `qrToken`
- Guest directory requires `MANAGE_GUESTS` and strips QR tokens / gate codes / bearer links
- Seating plan and party payloads no longer include guest `qrToken`
- Wallet export writes an audit log
- Ticket-revenue ledger remains on EventWallet `TICKET` book (prior batch)
- PostgreSQL concurrency tests exist and skip without `CELEVENTIC_PG_TEST_URL`
- Data deletion requests are queued with discovery; no automatic erase
- Customer support tickets: create, list, reply, admin assign/status
- Private GitHub setup documented

## Tests executed

See the session completion report after `npm run test:integrity` and `npm run test:gifts`.

## Remaining P0

- Private GitHub remote and first Actions run (workflow now includes typecheck, lint, Prisma, gifts, integrity, admission, SQLite concurrency, production build)
- Paystack sandbox and provider settlement
- Full Playwright payment → QR → admission against seeded data (lifecycle spec added; mocked payments only)
- Live VPS `pm2 show celeventic` confirmation (ecosystem file is now explicit single-writer)
- Written authorization before production deploy
