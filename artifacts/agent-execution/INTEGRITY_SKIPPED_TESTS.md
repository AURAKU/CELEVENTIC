# Integrity suite — skipped tests (documented, not disabled)

Recorded while fixing CI #117 (`574c6735`, Actions run 49192601486).

## Intentionally skipped (2)

Source: `src/services/tickets/__tests__/ticket-concurrency.pg.test.ts`

| Test | Why skipped |
|------|-------------|
| PostgreSQL simultaneous purchase of the last ticket does not oversell | Requires `CELEVENTIC_PG_TEST_URL` pointing at a dedicated Celeventic Postgres schema clone. Product Prisma schema is SQLite; a random Docker Postgres on :5432 is not that schema. |
| PostgreSQL duplicate payment callbacks post one ledger sale | Same gate. |

A third test in that file always runs and asserts the suite remains unexecuted when the URL is unset. These skips are **not** silenced failures; they record that Postgres concurrency proofs need an explicit disposable Postgres URL.

## Previously skipped when CI used `file:./prisma/ci.db` (now executed via isolated DBs)

| Suite | Database mark |
|-------|----------------|
| buyer cancellation of an unpaid ticket reservation | `/tmp/ticket-cancel.db` |
| organizer venue hold release | `/tmp/venue-release.db` |

The integrity runner provisions those disposable files and runs the suites in separate processes so they are no longer skipped in CI.

## Not skipped — were failing (fixed by isolated provisioning)

complimentary-refund, ticket-hold-expiry, ticket-last-unit, ticket-promoter-attribution, ticket-retrieval, ticket-sales-window, ticket-seat-hold-expiry, isolated-ticket-journey.
