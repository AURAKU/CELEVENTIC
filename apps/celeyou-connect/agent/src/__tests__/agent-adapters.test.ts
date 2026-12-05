import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  PcscApdu,
  PcscNfcAdapter,
  SimulatorNfcAdapter,
  assertApprovedCommandNfcDestination,
  encodeUriNdef,
  redactAgentDiagnosticPayload,
  verifySignedCommand,
  wrapType2Tlv,
  type SignedCommandEnvelope,
} from "../index";

describe("Phase 3/4: CeleYou Connect Agent, PC/SC APDU, Simulator & Security Protocol", () => {
  it("constructs valid ISO 14443 / PC/SC CCID APDUs and parses SW1/SW2 status bytes", () => {
    const uidApdu = PcscApdu.getUid();
    assert.deepEqual([...uidApdu], [0xff, 0xca, 0x00, 0x00, 0x00]);

    const readApdu = PcscApdu.readBinaryBlocks(4, 16);
    assert.deepEqual([...readApdu], [0xff, 0xb0, 0x00, 0x04, 0x10]);

    const writeApdu = PcscApdu.updateBinaryPage4Bytes(4, new Uint8Array([0x03, 0x10, 0xd1, 0x01]));
    assert.deepEqual([...writeApdu], [0xff, 0xd6, 0x00, 0x04, 0x04, 0x03, 0x10, 0xd1, 0x01]);

    const okRes = PcscApdu.checkApduSuccess(Buffer.from([0x04, 0xaa, 0xbb, 0x90, 0x00]));
    assert.equal(okRes.ok, true);
    assert.equal(okRes.swHex, "9000");
    assert.equal(okRes.data.length, 3);

    const failRes = PcscApdu.checkApduSuccess(Buffer.from([0x63, 0x00]));
    assert.equal(failRes.ok, false);
    assert.equal(failRes.swHex, "6300");
  });

  it("reports PC/SC availability honestly without crashing or faking hardware", async () => {
    const pcsc = new PcscNfcAdapter();
    const diag = await pcsc.getDiagnostics();
    assert.equal(diag.adapterType, "pcsc");
    assert.equal(typeof diag.transportAvailable, "boolean");
    const devices = await pcsc.discoverDevices();
    assert.ok(Array.isArray(devices));
    // Without this the PC/SC native listener keeps the test process alive forever when the module loads.
    await pcsc.dispose();
    await pcsc.dispose(); // idempotent
  });

  it("blocks SimulatorNfcAdapter instantiation when NODE_ENV === production", () => {
    const prev = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    try {
      assert.throws(() => new SimulatorNfcAdapter(), /disabled in production/i);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prev;
    }
  });

  it("executes full simulated write & readback and safely traps failure scenarios (#1-#8)", async () => {
    const sim = new SimulatorNfcAdapter();
    const url = "https://www.celeventic.com/n/simcardtoken001234";
    const tlv = wrapType2Tlv(encodeUriNdef(url));

    // No card present
    const missing = await sim.writeAndVerifyNdef({
      transportId: "sim://1",
      expectedUrl: url,
      tlvBytes: tlv,
    });
    assert.equal(missing.errorCode, "CARD_NOT_PRESENT");

    // Read-only reader
    const roReader = new SimulatorNfcAdapter({ readOnlyReader: true });
    const roRes = await roReader.writeAndVerifyNdef({
      transportId: "sim://1",
      expectedUrl: url,
      tlvBytes: tlv,
    });
    assert.equal(roRes.errorCode, "DEVICE_READ_ONLY");

    // Locked card
    sim.insertVirtualTag({ uidHex: "04112233", chipTechnology: "NTAG213", capacityBytes: 144, isLocked: true });
    const lockedRes = await sim.writeAndVerifyNdef({
      transportId: "sim://1",
      expectedUrl: url,
      tlvBytes: tlv,
    });
    assert.equal(lockedRes.errorCode, "CARD_LOCKED");

    // Insufficient memory
    sim.insertVirtualTag({ uidHex: "04112234", chipTechnology: "MIFARE_ULTRALIGHT", capacityBytes: 32 });
    const smallRes = await sim.writeAndVerifyNdef({
      transportId: "sim://1",
      expectedUrl: url,
      tlvBytes: tlv,
    });
    assert.equal(smallRes.errorCode, "CARD_MEMORY_INSUFFICIENT");

    // Mid-write USB disconnect => WRITE_OUTCOME_UNKNOWN
    sim.insertVirtualTag({ uidHex: "04112235", chipTechnology: "NTAG215", capacityBytes: 504 });
    sim.injectWriteFault("DISCONNECT");
    const discRes = await sim.writeAndVerifyNdef({
      transportId: "sim://1",
      expectedUrl: url,
      tlvBytes: tlv,
    });
    assert.equal(discRes.writeCommandIssued, true);
    assert.equal(discRes.readbackVerified, false);
    assert.equal(discRes.errorCode, "WRITE_OUTCOME_UNKNOWN");

    // Clean write & readback
    sim.insertVirtualTag({ uidHex: "04112236", chipTechnology: "NTAG215", capacityBytes: 504 });
    const okRes = await sim.writeAndVerifyNdef({
      transportId: "sim://1",
      expectedUrl: url,
      tlvBytes: tlv,
    });
    assert.equal(okRes.readbackVerified, true);
    assert.equal(okRes.observedPrimaryUri, url);

    // Content conflict without allowOverwrite
    const otherUrl = "https://www.celeventic.com/n/anothercard999";
    const conflictRes = await sim.writeAndVerifyNdef({
      transportId: "sim://1",
      expectedUrl: otherUrl,
      tlvBytes: wrapType2Tlv(encodeUriNdef(otherUrl)),
      allowOverwrite: false,
    });
    assert.equal(conflictRes.errorCode, "CARD_CONTENT_CONFLICT");
  });

  it("verifies signed command envelopes, blocks replay & tampering, and redacts secrets", () => {
    const key = "ws-test-signing-key-hex";
    const env: SignedCommandEnvelope = {
      commandId: "cmd_1",
      workstationId: "ws_1",
      jobId: null,
      physicalCardId: "pc_1",
      operation: "WRITE",
      expectedUrl: "https://www.celeventic.com/n/validtoken1234",
      nonce: "nonce_unique_1",
      expiresAtIso: new Date(Date.now() + 60_000).toISOString(),
      signature: "",
    };
    const canonical = JSON.stringify([
      env.commandId,
      env.workstationId,
      env.jobId ?? "",
      env.physicalCardId ?? "",
      env.operation,
      env.expectedUrl ?? "",
      env.nonce,
      env.expiresAtIso,
    ]);
    env.signature = createHmac("sha256", key).update(canonical).digest("hex");

    const seen = new Set<string>();
    assert.deepEqual(verifySignedCommand(env, key, seen), { ok: true });
    // Replay blocked
    assert.deepEqual(verifySignedCommand(env, key, seen), { ok: false, reason: "REPLAYED" });

    // Tampered URL blocked
    const tampered = { ...env, nonce: "nonce_unique_2", expectedUrl: "https://evil.com/n/x" };
    assert.deepEqual(verifySignedCommand(tampered, key, seen), {
      ok: false,
      reason: "INVALID_SIGNATURE",
    });

    assert.throws(() => assertApprovedCommandNfcDestination("https://evil.com/n/abc"));

    const redacted = redactAgentDiagnosticPayload({
      workstationSecret: "cyws_abc123",
      authHeader: "Bearer cyws_secret_token",
    });
    assert.equal(redacted.workstationSecret, "[REDACTED]");
    assert.equal(redacted.authHeader, "Bearer [REDACTED]");
  });

  it("reports accurate waiting-for-device state when no USB reader is connected", async () => {
    const { CeleYouConnectAgent } = await import("../agent-client");
    const emptyAdapter = {
      adapterType: "pcsc" as const,
      isSimulated: false,
      async getDiagnostics() {
        return {
          adapterType: "pcsc" as const,
          transportAvailable: true,
          details: "0 readers attached",
        };
      },
      async discoverDevices() {
        return [];
      },
    };
    let stored: unknown = null;
    const agent = new CeleYouConnectAgent({
      adapters: [emptyAdapter],
      vault: {
        async load() {
          return stored as never;
        },
        async save(c) {
          stored = c;
        },
        async clear() {
          stored = null;
        },
      },
    });
    await agent.initialize();
    const devices = await agent.discoverAllDevices();
    const snap = agent.getStatus();
    assert.equal(devices.length, 0);
    assert.deepEqual(snap.devices, []);
    assert.equal(snap.connectionState, "UNPAIRED");
    assert.equal(snap.workstationCode, null);
  });

  it("does not hang forever when the server accepts a heartbeat but never responds", async () => {
    const http = await import("node:http");
    const { CeleYouConnectAgent } = await import("../agent-client");
    const sockets = new Set<import("node:net").Socket>();
    const server = http.createServer(() => {
      /* never respond */
    });
    server.on("connection", (s) => sockets.add(s));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as import("node:net").AddressInfo).port;

    const creds = {
      serverBaseUrl: `http://127.0.0.1:${port}`,
      workstationId: "ws_hang",
      workstationCode: "WS-HANG",
      workstationName: "Hang test",
      workstationSecret: "secret",
      sessionToken: "token",
      commandSigningKey: "key",
      pairedAtIso: new Date().toISOString(),
    };
    const agent = new CeleYouConnectAgent({
      adapters: [],
      vault: {
        async load() {
          return creds;
        },
        async save() {},
        async clear() {},
      },
      requestTimeoutMs: 300,
    });
    await agent.initialize();
    const started = Date.now();
    try {
      await assert.rejects(() => agent.tickOnce("test"));
      assert.ok(Date.now() - started < 3000, "tickOnce must fail fast instead of hanging");
    } finally {
      for (const s of sockets) s.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
