import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  appendAuthDiagRecord,
  isAuthDiagEnabled,
  pruneAuthDiagRecords,
  readAuthDiagRecords,
  sanitizeAuthDiagRecord,
} from "../auth-diag-store";

const saved = {
  diag: process.env.CELEVENTIC_AUTH_DIAG,
  path: process.env.CELEVENTIC_AUTH_DIAG_PATH,
  until: process.env.CELEVENTIC_AUTH_DIAG_UNTIL,
  max: process.env.CELEVENTIC_AUTH_DIAG_MAX_EVENTS,
  ttl: process.env.CELEVENTIC_AUTH_DIAG_TTL_SECONDS,
};

afterEach(() => {
  for (const [key, value] of Object.entries({
    CELEVENTIC_AUTH_DIAG: saved.diag,
    CELEVENTIC_AUTH_DIAG_PATH: saved.path,
    CELEVENTIC_AUTH_DIAG_UNTIL: saved.until,
    CELEVENTIC_AUTH_DIAG_MAX_EVENTS: saved.max,
    CELEVENTIC_AUTH_DIAG_TTL_SECONDS: saved.ttl,
  })) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("restricted auth diagnostics", () => {
  it("stays disabled unless the flag is 1 and until has not passed", () => {
    delete process.env.CELEVENTIC_AUTH_DIAG;
    assert.equal(isAuthDiagEnabled(), false);
    process.env.CELEVENTIC_AUTH_DIAG = "1";
    process.env.CELEVENTIC_AUTH_DIAG_UNTIL = "2000-01-01T00:00:00.000Z";
    assert.equal(isAuthDiagEnabled(new Date("2026-12-23T00:00:00.000Z")), false);
    process.env.CELEVENTIC_AUTH_DIAG_UNTIL = "2099-01-01T00:00:00.000Z";
    assert.equal(isAuthDiagEnabled(new Date("2026-12-23T00:00:00.000Z")), true);
  });

  it("keeps reason codes only and drops identifiers, hashes, and secrets", () => {
    const record = sanitizeAuthDiagRecord(
      {
        method: "credentials",
        identifierType: "email",
        reason: "WRONG_PASSWORD",
        userId: "user_should_not_persist",
        email: "hidden@example.com",
        password: "secret",
        passwordHash: "hash",
        token: "tok",
      },
      "login_failure"
    );
    assert.equal(record.reason, "WRONG_PASSWORD");
    assert.equal(record.identifierType, "email");
    assert.equal("userId" in record, false);
    assert.equal(JSON.stringify(record).includes("hidden@example.com"), false);
    assert.equal(JSON.stringify(record).includes("secret"), false);
    assert.equal(JSON.stringify(record).includes("user_should_not_persist"), false);
  });

  it("enforces max-event retention on the diagnostics file", () => {
    const dir = mkdtempSync(join(tmpdir(), "auth-diag-"));
    process.env.CELEVENTIC_AUTH_DIAG = "1";
    process.env.CELEVENTIC_AUTH_DIAG_PATH = join(dir, "diag.ndjson");
    process.env.CELEVENTIC_AUTH_DIAG_MAX_EVENTS = "10";
    delete process.env.CELEVENTIC_AUTH_DIAG_UNTIL;
    try {
      for (let i = 0; i < 12; i += 1) {
        appendAuthDiagRecord({
          ts: new Date(Date.now() + i).toISOString(),
          event: "login_failure",
          reason: "USER_NOT_FOUND",
          identifierType: "phone",
        });
      }
      const rows = readAuthDiagRecords();
      assert.equal(rows.length, 10);
      const raw = readFileSync(process.env.CELEVENTIC_AUTH_DIAG_PATH, "utf8");
      assert.equal(raw.includes("userId"), false);
      const pruned = pruneAuthDiagRecords(
        [
          { ts: "2000-01-01T00:00:00.000Z", event: "login_failure", reason: "WRONG_PASSWORD" },
          { ts: new Date().toISOString(), event: "login_failure", reason: "WRONG_PASSWORD" },
        ],
        new Date()
      );
      assert.equal(pruned.length, 1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
