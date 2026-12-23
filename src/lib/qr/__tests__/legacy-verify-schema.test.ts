import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { legacyQrVerifySchema } from "../legacy-verify-schema";

describe("legacy QR verify request (CEL-QR-003)", () => {
  it("rejects a token without eventId", () => {
    const parsed = legacyQrVerifySchema.safeParse({ token: "qr_abc" });
    assert.equal(parsed.success, false);
  });

  it("accepts token, eventId, and optional gate", () => {
    const parsed = legacyQrVerifySchema.safeParse({
      token: "qr_abc",
      eventId: "evt_1",
      gate: "main",
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.deepEqual(parsed.data, {
        token: "qr_abc",
        eventId: "evt_1",
        gate: "main",
      });
    }
  });

  it("binds verification to SCAN_QR before calling qrService", () => {
    const route = readFileSync(
      new URL("../../../app/api/qr/verify/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(route, /legacyQrVerifySchema/);
    assert.match(route, /EventPermissionKey\.SCAN_QR/);
    assert.match(route, /status: 400/);
    assert.ok(route.indexOf("requireEventPermission") < route.indexOf("qrService.verifyQr"));
  });
});