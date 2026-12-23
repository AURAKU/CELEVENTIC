import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  parseClamdScanReply,
  pingMediaScanner,
  scanMediaBuffer,
  scanMediaFile,
} from "@/lib/ecosystem/media-scanner";
import { isMediaScanDeliverable, validatePrivateMediaUpload } from "@/lib/ecosystem/private-media";

const EICAR = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";

describe("private media scanner", () => {
  it("parses clean, infected, and empty ClamAV replies", () => {
    assert.equal(parseClamdScanReply("stream: OK").verdict, "CLEAN");
    assert.equal(parseClamdScanReply("stream: Eicar-Test-Signature FOUND").verdict, "QUARANTINED");
    assert.equal(parseClamdScanReply("").verdict, "ERROR");
  });

  it("keeps pending, quarantined, and blocked files undeliverable", () => {
    assert.equal(isMediaScanDeliverable("PENDING_SCAN"), false);
    assert.equal(isMediaScanDeliverable("QUARANTINED"), false);
    assert.equal(isMediaScanDeliverable("BLOCKED"), false);
    assert.equal(isMediaScanDeliverable("CLEAN"), true);
  });

  it("rejects spoofed MIME types before scanning", () => {
    const spoof = validatePrivateMediaUpload({
      declaredMime: "image/png",
      bytes: Buffer.from(EICAR, "utf8"),
    });
    assert.equal(spoof.ok, false);
  });

  it("detects EICAR and accepts a clean buffer when ClamAV is reachable", async () => {
    const ping = await pingMediaScanner();
    if (!ping.available) {
      assert.equal(ping.available, false);
      return;
    }
    const clean = await scanMediaBuffer(Buffer.from("celeventic-clean-fixture\n"));
    assert.equal(clean.verdict, "CLEAN");
    const infected = await scanMediaBuffer(Buffer.from(EICAR, "utf8"));
    assert.equal(infected.verdict, "QUARANTINED");
    assert.match(infected.signature ?? "", /Eicar/i);

    const dir = mkdtempSync(join(tmpdir(), "cele-scan-"));
    const file = join(dir, "clean.txt");
    writeFileSync(file, "clean-file-fixture\n");
    const fileResult = await scanMediaFile(file);
    assert.equal(fileResult.verdict, "CLEAN");
  });

  it("fails closed when the scanner socket is missing", async () => {
    const previous = process.env.CLAMD_SOCKET;
    process.env.CLAMD_SOCKET = "/tmp/celeventic-missing-clamd.sock";
    try {
      const ping = await pingMediaScanner(500);
      assert.equal(ping.available, false);
      const result = await scanMediaBuffer(Buffer.from("no-scanner"), 500);
      assert.equal(result.verdict === "UNAVAILABLE" || result.verdict === "TIMEOUT", true);
      assert.notEqual(result.verdict, "CLEAN");
    } finally {
      if (previous === undefined) delete process.env.CLAMD_SOCKET;
      else process.env.CLAMD_SOCKET = previous;
    }
  });
});
