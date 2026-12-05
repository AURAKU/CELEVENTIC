import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createIsolatedTestDatabase } from "./test-db-helper";

const { tmpDir, databaseUrl } = createIsolatedTestDatabase("celeyou-phase9-stale-");
process.env.DATABASE_URL = databaseUrl;

import { listWorkstations } from "../workstation.service";
import { listHardwareCompatibilityAndDevices } from "../hardware-registry.service";

describe("Phase 9 — a reader is only 'connected' while its workstation is heartbeating", () => {
  let wsId: string;

  before(async () => {
    const { prisma } = await import("@/lib/prisma");
    const ws = await prisma.productionWorkstation.create({
      data: {
        code: "WS-STALE-01",
        name: "Staleness test workstation",
        status: "ACTIVE",
        lastHeartbeatAt: new Date(),
      },
    });
    wsId = ws.id;
    await prisma.hardwareDevice.create({
      data: {
        workstationId: wsId,
        adapterType: "usb-hid",
        transportId: "hid://0416:8020:TEST",
        manufacturer: "RFID Reader",
        model: "RFID Reader",
        vendorId: "0416",
        productId: "8020",
        compatibilityStatus: "SDK_REQUIRED",
        isConnected: true,
        lastSeenAt: new Date(),
      },
    });
  });

  after(async () => {
    const { prisma } = await import("@/lib/prisma");
    await prisma.$disconnect();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("shows the reader connected while the workstation heartbeat is fresh", async () => {
    const list = await listWorkstations({});
    const ws = list.items.find((w) => w.id === wsId)!;
    assert.equal(ws.online, true);
    assert.equal(ws.devices[0].isConnected, true);
    assert.equal(ws.devices[0].staleConnection, false);

    const reg = await listHardwareCompatibilityAndDevices({});
    const dev = reg.connectedDevices.find((d) => d.workstationId === wsId)!;
    assert.equal(dev.isConnected, true);
  });

  it("stops reporting the reader as connected once the heartbeat goes stale", async () => {
    const { prisma } = await import("@/lib/prisma");
    await prisma.productionWorkstation.update({
      where: { id: wsId },
      data: { lastHeartbeatAt: new Date(Date.now() - 10 * 60_000) },
    });

    const list = await listWorkstations({});
    const ws = list.items.find((w) => w.id === wsId)!;
    assert.equal(ws.online, false);
    assert.equal(ws.devices[0].isConnected, false, "stale heartbeat must not display a live reader");
    assert.equal(ws.devices[0].staleConnection, true);

    const reg = await listHardwareCompatibilityAndDevices({});
    const dev = reg.connectedDevices.find((d) => d.workstationId === wsId)!;
    assert.equal(dev.isConnected, false);
    assert.equal(dev.staleConnection, true);
  });
});
