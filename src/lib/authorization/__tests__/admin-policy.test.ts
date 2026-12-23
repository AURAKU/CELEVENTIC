import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parseAuthorizationPolicy } from "@/lib/authorization/policy";

describe("authorization policy and admin secrecy", () => {
  it("does not invent commercial amount thresholds", () => {
    const policy = parseAuthorizationPolicy({ highValueMinor: 100000 });
    assert.equal("highValueMinor" in policy, false);
    assert.equal(policy.paymentStepUp, "pin_or_passkey");
  });

  it("keeps admin authorization APIs from returning secrets", () => {
    const source = readFileSync("src/app/api/admin/security/authorization/route.ts", "utf8");
    assert.match(source, /requireAdminSession/);
    assert.match(source, /status: 403/);
    assert.match(source, /passwords: false/);
    assert.match(source, /pins: false/);
    assert.match(source, /biometricTemplates: false/);
    assert.match(source, /authenticatorPrivateKeys: false/);
  });

  it("requires an admin session before reading or changing default QR branding", () => {
    const source = readFileSync("src/app/api/admin/qr-branding/route.ts", "utf8");
    const getBlock = source.slice(source.indexOf("export async function GET"), source.indexOf("export async function PUT"));
    const putBlock = source.slice(source.indexOf("export async function PUT"));
    assert.match(getBlock, /requireAdminSession/);
    assert.match(getBlock, /status: 403/);
    assert.match(putBlock, /requireAdminSession/);
    assert.match(putBlock, /status: 403/);
  });
});
