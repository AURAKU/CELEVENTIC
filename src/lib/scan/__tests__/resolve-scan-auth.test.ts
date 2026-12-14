/**
 * resolveCeleventicScan authorization grants for door / admission credentials.
 *
 * Injects auth/credential deps so this never queries production.db or
 * prisma/integration-test.db. Classification coverage lives in
 * classify-celeventic-qr.test.ts — this file only checks grant wiring.
 *
 *   npx tsx --test --test-concurrency=1 \
 *     src/lib/scan/__tests__/resolve-scan-auth.test.ts
 */

import assert from "node:assert/strict";
import { before, beforeEach, describe, it } from "node:test";
import type { UserRole } from "@prisma/client";
import type { ScanResolution } from "@/lib/scan/classify-celeventic-qr";
import type { ResolveScanAuthDeps } from "@/lib/scan/resolve-scan";

const SAFE_DB = "file:/tmp/resolve-scan-auth-unused.db";
const databaseUrl = process.env.DATABASE_URL ?? "";
if (
  databaseUrl.includes("production.db") ||
  databaseUrl.includes("integration-test.db") ||
  databaseUrl.includes("prisma/dev.db")
) {
  throw new Error("Refusing to load resolve-scan against a shared database");
}
process.env.DATABASE_URL = SAFE_DB;

const EVENT_ID = "evt_scan_auth_probe";
const ADMISSION_TOKEN = "door_admission_token1";
const UNKNOWN_TOKEN = "unknown_gate_token01";

let allowScan = false;
let admissionKnown = true;

type ResolveFn = (
  raw: string,
  actor: { id: string; role: UserRole },
  deps?: ResolveScanAuthDeps
) => Promise<ScanResolution>;

let resolveCeleventicScan: ResolveFn;
let CELEPAY_SCAN_HREF: string;

function actor(id: string, role: UserRole = "STAFF") {
  return { id, role };
}

function authDeps(): ResolveScanAuthDeps {
  return {
    canOpenEvent: async () => false,
    canScanEvent: async () => allowScan,
    knownCredential: async (token: string) => {
      if (!admissionKnown || token !== ADMISSION_TOKEN) return null;
      return { kind: "admission", eventId: EVENT_ID };
    },
    canAccessAdminPanel: () => false,
  };
}

function assertNoPrivilegedHref(result: { href: string | null }) {
  const href = result.href ?? "";
  assert.equal(href.startsWith("/dashboard/qr-admission"), false);
  assert.equal(href.startsWith("/dashboard/events/"), false);
  assert.equal(href.startsWith("/admin"), false);
  assert.equal(JSON.stringify(result).includes("/dashboard/qr-admission"), false);
}

describe("resolveCeleventicScan door authorization", () => {
  before(async () => {
    ({ resolveCeleventicScan } = await import("@/lib/scan/resolve-scan"));
    ({ CELEPAY_SCAN_HREF } = await import("@/lib/scan/classify-celeventic-qr"));
  });

  beforeEach(() => {
    allowScan = false;
    admissionKnown = true;
  });

  it("refuses an unauthorized actor scanning an admission credential without a privileged href", async () => {
    allowScan = false;
    const result = await resolveCeleventicScan(
      ADMISSION_TOKEN,
      actor("stranger", "GUEST"),
      authDeps()
    );
    assertNoPrivilegedHref(result);
    assert.equal(JSON.stringify(result).includes(`eventId=${EVENT_ID}`), false);
  });

  it("opens the door scanner for an authorized SCAN_QR actor without embedding the secret", async () => {
    allowScan = true;
    const result = await resolveCeleventicScan(
      ADMISSION_TOKEN,
      actor("door-staff", "STAFF"),
      authDeps()
    );
    assert.equal(result.outcome, "open");
    assert.equal(result.href, `/dashboard/qr-admission?eventId=${EVENT_ID}`);
    assert.equal(JSON.stringify(result).includes(ADMISSION_TOKEN), false);
    assert.equal(result.href?.includes(ADMISSION_TOKEN), false);
  });

  it("payment_safe still strips the recipient id", async () => {
    const raw = "cele://v1/pay-receive/user_secret_99";
    const result = await resolveCeleventicScan(raw, actor("anyone", "GUEST"), authDeps());
    assert.equal(result.kind, "payment");
    assert.equal(result.outcome, "open");
    assert.equal(result.href, CELEPAY_SCAN_HREF);
    assert.equal(JSON.stringify(result).includes("user_secret_99"), false);
    assert.equal(result.href?.includes("wallet"), false);
  });

  it("returns unknown refused when the gateToken credential is not known", async () => {
    admissionKnown = false;
    allowScan = true;
    const result = await resolveCeleventicScan(
      UNKNOWN_TOKEN,
      actor("door-staff", "STAFF"),
      authDeps()
    );
    assert.equal(result.outcome, "refused");
    assert.equal(result.kind, "unknown");
    assert.equal(result.href, null);
    assert.match(result.message, /not an active Celeventic pass/i);
    assertNoPrivilegedHref(result);
  });

  it("keeps staff door links closed unless SCAN_QR is granted", async () => {
    allowScan = false;
    const denied = await resolveCeleventicScan(
      `/dashboard/qr-admission?eventId=${EVENT_ID}`,
      actor("stranger", "GUEST"),
      authDeps()
    );
    assert.equal(denied.href, null);
    assertNoPrivilegedHref(denied);

    allowScan = true;
    const allowed = await resolveCeleventicScan(
      `/dashboard/qr-admission?eventId=${EVENT_ID}`,
      actor("door-staff", "STAFF"),
      authDeps()
    );
    assert.equal(allowed.outcome, "open");
    assert.equal(allowed.href, `/dashboard/qr-admission?eventId=${EVENT_ID}`);
  });
});
