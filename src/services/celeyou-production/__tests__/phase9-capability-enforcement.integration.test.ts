import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createIsolatedTestDatabase } from "./test-db-helper";

const { tmpDir, databaseUrl } = createIsolatedTestDatabase("celeyou-phase9-capgate-");
process.env.DATABASE_URL = databaseUrl;

import { createSignedWorkstationCommand, pollNextWorkstationCommand } from "../workstation.service";

const SUPPORTED_CAPS = JSON.stringify({
  readNdef: "SUPPORTED", writeNdef: "SUPPORTED", verifyNdef: "SUPPORTED", formatCard: "SUPPORTED", lockCard: "UNSUPPORTED",
});

describe("Phase 9 — capability enforcement below the API route (service + dispatch)", () => {
  let wsId: string;
  let otherWsId: string;
  let sdkDeviceId: string;
  let goodDeviceId: string;
  let otherWsDeviceId: string;
  let operatorId: string;

  async function db() {
    return (await import("@/lib/prisma")).prisma;
  }
  async function commandCount() {
    return (await db()).workstationCommand.count();
  }
  async function expectRefused(run: () => Promise<unknown>, code: string) {
    const before = await commandCount();
    await assert.rejects(run(), (e: { code?: string }) => {
      assert.equal(e.code, code);
      return true;
    });
    assert.equal(await commandCount(), before, "a refused command must not create a command row");
  }
  function enqueue(operation: "READ" | "WRITE" | "FORMAT" | "LOCK" | "VERIFY" | "DISCOVER", deviceId: string | null, workstationId = wsId) {
    return createSignedWorkstationCommand({
      workstationId, deviceId, operatorUserId: operatorId, operation, payload: { transportId: "t" },
    });
  }

  before(async () => {
    const prisma = await db();
    const user = await prisma.user.create({
      data: { email: "capgate@celeventic.test", name: "Cap Gate", role: "SUPER_ADMIN", status: "ACTIVE" },
    });
    operatorId = user.id;
    const mk = (code: string) =>
      prisma.productionWorkstation.create({
        data: { code, name: code, status: "ACTIVE", credentialHash: "hash", lastHeartbeatAt: new Date() },
      });
    wsId = (await mk("WS-CAP-01")).id;
    otherWsId = (await mk("WS-CAP-02")).id;
    const dev = (workstationId: string, transportId: string, status: string, caps: string) =>
      prisma.hardwareDevice.create({
        data: {
          workstationId, adapterType: "usb-hid", transportId, manufacturer: "V", model: "M",
          compatibilityStatus: status, capabilitiesJson: caps, isConnected: true, lastSeenAt: new Date(),
        },
      });
    sdkDeviceId = (await dev(wsId, "hid://0416:8020:T", "SDK_REQUIRED", "{}")).id;
    goodDeviceId = (await dev(wsId, "pcsc://good", "SUPPORTED", SUPPORTED_CAPS)).id;
    otherWsDeviceId = (await dev(otherWsId, "pcsc://other", "SUPPORTED", SUPPORTED_CAPS)).id;
  });

  after(async () => {
    await (await db()).$disconnect();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  for (const [op, code] of [["READ", "SDK_REQUIRED"], ["VERIFY", "SDK_REQUIRED"], ["WRITE", "SDK_REQUIRED"], ["FORMAT", "SDK_REQUIRED"], ["LOCK", "SDK_REQUIRED"]] as const) {
    it(`service refuses ${op} on an SDK_REQUIRED reader and creates no command`, async () => {
      await expectRefused(() => enqueue(op, sdkDeviceId), code);
    });
  }

  it("service refuses a card operation with no reader selected", async () => {
    await expectRefused(() => enqueue("READ", null), "DEVICE_NOT_FOUND");
  });

  it("service refuses a reader that belongs to a different workstation", async () => {
    await expectRefused(() => enqueue("READ", otherWsDeviceId), "DEVICE_DISCONNECTED");
  });

  it("service refuses LOCK even on a fully supported reader that does not support locking", async () => {
    await expectRefused(() => enqueue("LOCK", goodDeviceId), "DEVICE_READ_ONLY");
  });

  it("positive control: READ on a SUPPORTED reader is queued, DISCOVER needs no reader", async () => {
    const read = await enqueue("READ", goodDeviceId);
    assert.equal(read.status, "AUTHORIZED");
    const disc = await enqueue("DISCOVER", null);
    assert.equal(disc.status, "AUTHORIZED");
    // drain so later tests start clean
    await pollNextWorkstationCommand(wsId);
    await pollNextWorkstationCommand(wsId);
  });

  it("dispatch re-gate: a queued READ is NOT handed to the agent after the reader is reclassified SDK_REQUIRED", async () => {
    const prisma = await db();
    const cmd = await enqueue("READ", goodDeviceId);
    await prisma.hardwareDevice.update({ where: { id: goodDeviceId }, data: { compatibilityStatus: "SDK_REQUIRED" } });
    const polled = await pollNextWorkstationCommand(wsId);
    assert.equal(polled, null, "stale authorization must not be dispatched");
    const row = await prisma.workstationCommand.findUniqueOrThrow({ where: { id: cmd.id } });
    assert.equal(row.status, "FAILED");
    assert.equal(row.errorCode, "SDK_REQUIRED");
    const audit = await prisma.productionAuditEvent.count({ where: { operationType: "WORKSTATION_CMD_READ_REFUSED_AT_DISPATCH" } });
    assert.ok(audit >= 1, "the refusal must be audited");
  });

  it("dispatch re-gate: a queued READ is NOT dispatched after the reader disconnects", async () => {
    const prisma = await db();
    await prisma.hardwareDevice.update({
      where: { id: goodDeviceId },
      data: { compatibilityStatus: "SUPPORTED", isConnected: true },
    });
    const cmd = await enqueue("READ", goodDeviceId);
    await prisma.hardwareDevice.update({ where: { id: goodDeviceId }, data: { isConnected: false } });
    assert.equal(await pollNextWorkstationCommand(wsId), null);
    const row = await prisma.workstationCommand.findUniqueOrThrow({ where: { id: cmd.id } });
    assert.equal(row.errorCode, "DEVICE_DISCONNECTED");
  });

  it("dispatch re-gate skips a refused command and still delivers the next legitimate one", async () => {
    const prisma = await db();
    await prisma.hardwareDevice.update({ where: { id: goodDeviceId }, data: { isConnected: true, compatibilityStatus: "SUPPORTED" } });
    const first = await enqueue("READ", goodDeviceId);
    await prisma.hardwareDevice.update({ where: { id: goodDeviceId }, data: { isConnected: false } });
    // second command is a non-card operation, so it stays legitimate
    const second = await enqueue("DISCOVER", null);
    const polled = await pollNextWorkstationCommand(wsId);
    assert.equal(polled?.commandId, second.id);
    assert.equal((await prisma.workstationCommand.findUniqueOrThrow({ where: { id: first.id } })).status, "FAILED");
  });

  it("service refuses card operations when the workstation heartbeat is stale", async () => {
    const prisma = await db();
    await prisma.hardwareDevice.update({ where: { id: goodDeviceId }, data: { isConnected: true } });
    await prisma.productionWorkstation.update({ where: { id: wsId }, data: { lastHeartbeatAt: new Date(Date.now() - 10 * 60_000) } });
    await expectRefused(() => enqueue("READ", goodDeviceId), "WORKSTATION_OFFLINE");
  });
});
