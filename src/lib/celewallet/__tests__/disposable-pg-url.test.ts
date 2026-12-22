import assert from "node:assert/strict";
import test from "node:test";
import {
  assertDisposableCeleWalletPgUrl,
  parseCeleWalletPgUrl,
  requireCeleWalletTestDatabaseUrl,
  withCeleWalletDatabaseName,
} from "@/lib/celewallet/disposable-pg-url";

test("parses a disposable CI PostgreSQL URL", () => {
  const parsed = parseCeleWalletPgUrl(
    "postgresql://celewallet_ci:ci-celewallet-placeholder@127.0.0.1:55432/celewallet_ci?connection_limit=10"
  );
  assert.equal(parsed.host, "127.0.0.1");
  assert.equal(parsed.port, "55432");
  assert.equal(parsed.user, "celewallet_ci");
  assert.equal(parsed.database, "celewallet_ci");
});

test("accepts a disposable restore-verify database on loopback", () => {
  const parsed = assertDisposableCeleWalletPgUrl(
    "postgresql://celewallet_ci:ci-celewallet-placeholder@127.0.0.1:55440/celewallet_restore_verify_abc123?connection_limit=10"
  );
  assert.equal(parsed.database, "celewallet_restore_verify_abc123");
});

test("refuses the long-lived sandbox ledger", () => {
  assert.throws(
    () =>
      assertDisposableCeleWalletPgUrl(
        "postgresql://celewallet_dev@127.0.0.1:55432/celewallet_sandbox?connection_limit=30"
      ),
    /protected|celewallet_sandbox|celewallet_dev/
  );
});

test("refuses host port 5432", () => {
  assert.throws(
    () =>
      assertDisposableCeleWalletPgUrl(
        "postgresql://celewallet_ci:ci-celewallet-placeholder@127.0.0.1:5432/celewallet_ci"
      ),
    /5432/
  );
});

test("rewrites only the database name when building a restore URL", () => {
  const restored = withCeleWalletDatabaseName(
    "postgresql://celewallet_ci:ci-celewallet-placeholder@127.0.0.1:55440/celewallet_ci?connection_limit=10",
    "celewallet_restore_verify_abc123"
  );
  const parsed = parseCeleWalletPgUrl(restored);
  assert.equal(parsed.user, "celewallet_ci");
  assert.equal(parsed.database, "celewallet_restore_verify_abc123");
  assert.equal(parsed.port, "55440");
});

test("CI mode refuses a missing disposable URL", () => {
  const previousFlag = process.env.CELEVENTIC_CI_REQUIRE_DISPOSABLE_PG;
  const previousUrl = process.env.CELEWALLET_DATABASE_URL;
  process.env.CELEVENTIC_CI_REQUIRE_DISPOSABLE_PG = "1";
  delete process.env.CELEWALLET_DATABASE_URL;
  try {
    assert.throws(() => requireCeleWalletTestDatabaseUrl(), /required/);
  } finally {
    if (previousFlag === undefined) delete process.env.CELEVENTIC_CI_REQUIRE_DISPOSABLE_PG;
    else process.env.CELEVENTIC_CI_REQUIRE_DISPOSABLE_PG = previousFlag;
    if (previousUrl === undefined) delete process.env.CELEWALLET_DATABASE_URL;
    else process.env.CELEWALLET_DATABASE_URL = previousUrl;
  }
});
