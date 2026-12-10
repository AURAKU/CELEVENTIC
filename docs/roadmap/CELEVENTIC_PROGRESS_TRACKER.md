# Celeventic progress tracker

Updated: 10 Dec 2026 — integration branch. Continue from the commits below. Do not reopen finished product renames.

## Current

- Landing visual refinement is committed. Icon registry `83d52468` stays unmerged until independent visual approval.
- CelePocket is the only intelligence product. Signed-in memory, tasks, and the local calendar work without the preview flag. A due or reminder time writes a private local calendar block. Conversation, live voice, autonomous actions, and external calendars stay off. CeleAI ids remain as compatibility.
- CelePay is the fintech product. CeleWallet is its ledger and redirects to `/dashboard/celepay`. Live-money flags stay off.
- CelePalm is a gated CeleYou biometric beside NFC and QR.
- CeleBusiness opens the existing vendor portal. Payroll and merchant collection stay gated.
- CeleFind dashboard is `/dashboard/celefind`. A standard passive card does not gain GPS.
- CeleRewards has a gated dashboard at `/dashboard/celerewards`. No points balance is stored.
- CelePass remains the existing ticket surface at `/dashboard/tickets`.

## Checkpoint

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
