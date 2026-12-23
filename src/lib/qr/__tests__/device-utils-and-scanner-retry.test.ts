import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { canUseCamera } from "@/lib/qr/device-utils";

describe("canUseCamera", () => {
  it("is false in Node (no secure window / mediaDevices)", () => {
    assert.equal(canUseCamera(), false);
  });
});

describe("Universal Scanner camera Retry", () => {
  it("exposes Retry that re-checks canUseCamera and remounts the scanner", () => {
    const client = readFileSync(
      join(process.cwd(), "src/components/ecosystem/universal-scanner-client.tsx"),
      "utf8"
    );

    assert.match(client, /data-scan-camera-retry/);
    assert.match(client, /function retryCamera/);
    assert.match(client, /canUseCamera\(\)/);
    assert.match(client, /setScannerKey/);
    assert.match(client, /key=\{scannerKey\}/);
    assert.match(client, />\s*Retry\s*</);
    // Paste / resolve path stays available alongside camera recovery.
    assert.match(client, /id="scan-payload"/);
    assert.match(client, /Paste a Celeventic link/);
  });
});
