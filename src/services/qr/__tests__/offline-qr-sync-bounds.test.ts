import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import path from "node:path";

const root = path.resolve(__dirname, "../../..");

describe("legacy offline QR sync bounds", () => {
  it("caps guest and ticket sync loads and reports truncation", () => {
    const service = readFileSync(path.join(root, "services/qr/offline-qr.service.ts"), "utf8");
    assert.match(service, /OFFLINE_SYNC_CAP\s*=\s*5000/);
    assert.match(service, /truncated:\s*guests\.length\s*>=\s*OFFLINE_SYNC_CAP/);
    assert.match(service, /take:\s*OFFLINE_SYNC_CAP/);
  });

  it("advertises Sunset and successor Link on the legacy offline route", () => {
    const route = readFileSync(path.join(root, "app/api/qr/offline/route.ts"), "utf8");
    assert.match(route, /Deprecation:\s*"true"/);
    assert.match(route, /Sunset:\s*"Sat, 14 Mar 2026/);
    assert.match(route, /\/api\/admission\/offline/);
    assert.match(route, /X-Celeventic-Prefer":\s*"guest-entry-pass"/);
  });
});
