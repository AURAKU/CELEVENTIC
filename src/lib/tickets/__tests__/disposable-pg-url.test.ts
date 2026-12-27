import assert from "node:assert/strict";
import test from "node:test";
import { assertDisposableTicketPgUrl, parseTicketPgUrl } from "@/lib/tickets/disposable-pg-url";

test("parses a disposable ticket PostgreSQL URL", () => {
  const parsed = parseTicketPgUrl(
    "postgresql://celewallet_ci@127.0.0.1:55432/celeventic_pg_test"
  );
  assert.equal(parsed.host, "127.0.0.1");
  assert.equal(parsed.port, "55432");
  assert.equal(parsed.user, "celewallet_ci");
  assert.equal(parsed.database, "celeventic_pg_test");
});

test("accepts the isolated ticket database on loopback 55432", () => {
  const parsed = assertDisposableTicketPgUrl(
    "postgresql://celewallet_ci@127.0.0.1:55432/celeventic_pg_test"
  );
  assert.equal(parsed.database, "celeventic_pg_test");
});

test("refuses the CeleWallet ledger database", () => {
  assert.throws(
    () =>
      assertDisposableTicketPgUrl(
        "postgresql://celewallet_ci@127.0.0.1:55432/celewallet_ci"
      ),
    /celeventic_pg_test|protected/
  );
});

test("refuses host port 5432", () => {
  assert.throws(
    () =>
      assertDisposableTicketPgUrl(
        "postgresql://celewallet_ci@127.0.0.1:5432/celeventic_pg_test"
      ),
    /5432/
  );
});

test("refuses a non-loopback host", () => {
  assert.throws(
    () =>
      assertDisposableTicketPgUrl(
        "postgresql://celewallet_ci@10.0.0.8:55432/celeventic_pg_test"
      ),
    /loopback/
  );
});
