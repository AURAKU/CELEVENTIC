import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { createIsolatedTestDatabase } from "./test-db-helper";

const { tmpDir, databaseUrl } = createIsolatedTestDatabase("celeyou-prod-phase3-");
process.env.DATABASE_URL = databaseUrl;

type Prisma = typeof import("@/lib/prisma")["prisma"];
let prisma: Prisma;

async function db() {
  if (!prisma) ({ prisma } = await import("@/lib/prisma"));
  return prisma;
}

describe("Phase 3 & 4 Integration: Workstation Pairing, Agent Auth, Signed Commands, Replay & Revocation", () => {
  let adminUserId: string;
  let digitalCardId: string;

  before(async () => {
    const client = await db();
    const admin = await client.user.create({
      data: {
        email: `p3-admin-${randomUUID().slice(0, 6)}@celeventic.test`,
        name: "Phase3 Admin",
        role: "SUPER_ADMIN",
        status: "ACTIVE",
      },
    });
    adminUserId = admin.id;

    const card = await client.digitalBusinessCard.create({
      data: {
        userId: adminUserId,
        slug: `p3-card-${randomUUID().slice(0, 6)}`,
        publicToken: `qr_${randomUUID().replace(/-/g, "").slice(0, 14)}`,
        displayName: "Esi Mensah",
        subscriptionStatus: "ACTIVE",
      },
    });
    digitalCardId = card.id;
  });

  after(async () => {
    if (prisma) await prisma.$disconnect();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("pairs a workstation with single-use code, authenticates heartbeats, and rejects pairing code reuse", async () => {
    const {
      createWorkstationAndMintPairingCode,
      pairWorkstationWithCode,
      authenticateConnectAgentRequest,
      processAgentHeartbeat,
    } = await import("@/services/celeyou-production/workstation.service");

    const minted = await createWorkstationAndMintPairingCode({
      code: "WS-ACCRA-01",
      name: "Bench 1",
      actorUserId: adminUserId,
    });
    assert.ok(minted.pairingCode.length >= 12);

    const paired = await pairWorkstationWithCode({
      workstationCode: "WS-ACCRA-01",
      pairingCode: minted.pairingCode,
      hostname: "bench1.local",
      osPlatform: "darwin",
      osArch: "arm64",
      appVersion: "1.0.0",
    });
    assert.equal(paired.workstationCode, "WS-ACCRA-01");
    assert.ok(paired.workstationSecret.startsWith("cyws_"));
    assert.ok(paired.commandSigningKey.length === 64);

    // Pairing code is single-use
    await assert.rejects(
      () =>
        pairWorkstationWithCode({
          workstationCode: "WS-ACCRA-01",
          pairingCode: minted.pairingCode,
        }),
      /invalid workstation pairing code/i
    );

    const authedWs = await authenticateConnectAgentRequest({
      workstationId: paired.workstationId,
      workstationSecret: paired.workstationSecret,
      sessionToken: paired.sessionToken,
    });
    assert.equal(authedWs.code, "WS-ACCRA-01");

    const hb = await processAgentHeartbeat({
      workstationId: paired.workstationId,
      osPlatform: "darwin",
      osArch: "arm64",
      appVersion: "1.0.0",
      devices: [
        {
          adapterType: "pcsc",
          transportId: "ACS ACR1252 Dual Reader PICC",
          manufacturer: "ACS",
          model: "ACR1252U",
          vendorId: "072f",
          productId: "223b",
          capabilities: { readNdef: "SUPPORTED", writeNdef: "SUPPORTED" },
        },
      ],
    });
    assert.equal(hb.ok, true);
    assert.equal(hb.connectedDevicesCount, 1);

    const client = await db();
    const device = await client.hardwareDevice.findFirst({
      where: { workstationId: paired.workstationId },
    });
    assert.ok(device);
    // Candidate device must remain UNTESTED until HIL acceptance — never auto-VERIFIED
    assert.equal(device.compatibilityStatus, "UNTESTED");
    assert.equal(device.isConnected, true);
  });

  it("delivers signed commands, detects replay, records mid-write reconciliation, and enforces workstation revocation", async () => {
    const {
      createWorkstationAndMintPairingCode,
      pairWorkstationWithCode,
      createSignedWorkstationCommand,
      pollNextWorkstationCommand,
      submitWorkstationCommandResult,
      revokeWorkstation,
      authenticateConnectAgentRequest,
    } = await import("@/services/celeyou-production/workstation.service");
    const {
      assignPhysicalCardAtWorkstation,
      startEncodingOperation,
    } = await import("@/services/celeyou-production/encoding.service");
    const { verifyCommandEnvelope } = await import("@/lib/celeyou-production/tokens");

    const minted = await createWorkstationAndMintPairingCode({
      code: "WS-KUMASI-02",
      name: "Kumasi Bench",
      actorUserId: adminUserId,
    });
    const paired = await pairWorkstationWithCode({
      workstationCode: "WS-KUMASI-02",
      pairingCode: minted.pairingCode,
    });

    const card = await assignPhysicalCardAtWorkstation({
      digitalCardId,
      actorUserId: adminUserId,
      workstationId: paired.workstationId,
    });

    const op = await startEncodingOperation({
      physicalCardId: card.id,
      operatorUserId: adminUserId,
      adapterType: "pcsc",
      operationType: "WRITE",
      workstationId: paired.workstationId,
    });

    // A WRITE command may only exist against a connected reader that explicitly reports SUPPORTED capabilities
    // (enforced in the command service, below the API route) and a workstation with a fresh heartbeat.
    await prisma.productionWorkstation.update({
      where: { id: paired.workstationId },
      data: { lastHeartbeatAt: new Date() },
    });
    const writer = await prisma.hardwareDevice.create({
      data: {
        workstationId: paired.workstationId,
        adapterType: "pcsc",
        transportId: "pcsc://phase3-test-writer",
        manufacturer: "Test",
        model: "Phase3 PC/SC writer (test fixture)",
        compatibilityStatus: "SUPPORTED",
        capabilitiesJson: JSON.stringify({ readNdef: "SUPPORTED", writeNdef: "SUPPORTED", verifyNdef: "SUPPORTED" }),
        isConnected: true,
        lastSeenAt: new Date(),
      },
    });

    const cmd = await createSignedWorkstationCommand({
      workstationId: paired.workstationId,
      deviceId: writer.id,
      physicalCardId: card.id,
      encodingOpId: op.id,
      operatorUserId: adminUserId,
      operation: "WRITE",
      expectedUrl: card.nfcDestinationUrl,
      payload: { expectedUrl: card.nfcDestinationUrl },
    });

    const polled = await pollNextWorkstationCommand(paired.workstationId);
    assert.ok(polled);
    assert.equal(polled.commandId, cmd.id);

    // Agent verifies HMAC signature using its workstation-scoped key
    const sigCheck = verifyCommandEnvelope(
      {
        commandId: polled.commandId,
        workstationId: polled.workstationId,
        jobId: polled.jobId,
        physicalCardId: polled.physicalCardId,
        operation: polled.operation,
        expectedUrl: String(polled.payload.expectedUrl),
        nonce: polled.nonce,
        expiresAtIso: polled.expiresAtIso,
      },
      polled.signature,
      { secretOverride: paired.commandSigningKey }
    );
    assert.deepEqual(sigCheck, { ok: true });

    // Submit WRITE_OUTCOME_UNKNOWN (Scenario #1/#2 USB disconnect mid-write)
    const unknownRes = await submitWorkstationCommandResult({
      workstationId: paired.workstationId,
      commandId: cmd.id,
      outcome: "WRITE_OUTCOME_UNKNOWN",
      errorCode: "WRITE_OUTCOME_UNKNOWN",
      message: "USB reader unplugged during page 7",
    });
    assert.equal(unknownRes.status, "RECONCILIATION_REQUIRED");

    const client = await db();
    const cardAfterUnknown = await client.physicalCard.findUnique({ where: { id: card.id } });
    assert.equal(cardAfterUnknown?.encodingStatus, "WRITE_OUTCOME_UNKNOWN");

    // Second command succeeds with readback verified, and replay is rejected
    const card2 = await assignPhysicalCardAtWorkstation({
      digitalCardId,
      actorUserId: adminUserId,
      workstationId: paired.workstationId,
    });
    const op2 = await startEncodingOperation({
      physicalCardId: card2.id,
      operatorUserId: adminUserId,
      adapterType: "pcsc",
      operationType: "WRITE",
      workstationId: paired.workstationId,
    });
    const cmd2 = await createSignedWorkstationCommand({
      workstationId: paired.workstationId,
      deviceId: writer.id,
      physicalCardId: card2.id,
      encodingOpId: op2.id,
      operatorUserId: adminUserId,
      operation: "WRITE",
      expectedUrl: card2.nfcDestinationUrl,
      payload: { expectedUrl: card2.nfcDestinationUrl },
    });
    await pollNextWorkstationCommand(paired.workstationId);

    const okRes = await submitWorkstationCommandResult({
      workstationId: paired.workstationId,
      commandId: cmd2.id,
      outcome: "SUCCEEDED",
      adapterType: "pcsc",
      deviceModel: "ACR1252U",
      uidHex: "04:12:34:56:78",
      chipTechnology: "NTAG215",
      detectedCapacityBytes: 504,
      observedPrimaryUri: card2.nfcDestinationUrl,
      readbackMatched: true,
    });
    assert.equal(okRes.status, "SUCCEEDED");

    const card2After = await client.physicalCard.findUnique({ where: { id: card2.id } });
    assert.equal(card2After?.encodingStatus, "VERIFIED");
    assert.equal(card2After?.verificationStatus, "AUTO_VERIFIED");
    assert.equal(card2After?.lifecycleStatus, "PRODUCED");

    // Replay rejected
    await assert.rejects(
      () =>
        submitWorkstationCommandResult({
          workstationId: paired.workstationId,
          commandId: cmd2.id,
          outcome: "SUCCEEDED",
        }),
      /replay rejected/i
    );

    // Scenario #22: Workstation revocation immediately kills credentials & sessions
    await revokeWorkstation({
      workstationId: paired.workstationId,
      actorUserId: adminUserId,
      reason: "Operator laptop decommissioned",
    });

    await assert.rejects(
      () =>
        authenticateConnectAgentRequest({
          workstationId: paired.workstationId,
          workstationSecret: paired.workstationSecret,
          sessionToken: paired.sessionToken,
        }),
      /inactive, suspended, or revoked/i
    );
  });
});
