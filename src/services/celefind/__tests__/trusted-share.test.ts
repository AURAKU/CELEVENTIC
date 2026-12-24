import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  registerCeleFindDevice,
  type CeleFindDeviceRecord,
  type CeleFindDeviceRepository,
} from "../devices.service";
import {
  createMemoryTrustedShareStore,
  listCeleFindSharesForTrusted,
  revokeCeleFindDeviceShare,
  shareCeleFindDevice,
} from "../trusted-share.service";

function memoryRepo(): CeleFindDeviceRepository & { devices: CeleFindDeviceRecord[] } {
  const devices: CeleFindDeviceRecord[] = [];
  let seq = 0;
  return {
    devices,
    async create(input) {
      const stored: CeleFindDeviceRecord = { id: `device_${++seq}`, ...input };
      devices.push(stored);
      return stored;
    },
    async findById(id) {
      return devices.find((device) => device.id === id) ?? null;
    },
    async countActive() {
      return devices.filter((device) => device.status === "ACTIVE").length;
    },
    async listActive() {
      return devices.filter((device) => device.status === "ACTIVE");
    },
    async setRemoved(id, updatedAt) {
      const current = devices.find((device) => device.id === id);
      if (!current) throw new Error("missing");
      current.status = "REMOVED";
      current.updatedAt = updatedAt;
      return current;
    },
    async setOwner(id, ownerUserId, updatedAt) {
      const current = devices.find((device) => device.id === id);
      if (!current) throw new Error("missing");
      current.ownerUserId = ownerUserId;
      current.updatedAt = updatedAt;
      return current;
    },
  };
}

describe("CeleFind trusted-person sharing", () => {
  it("previews then persists a share without copying a location, and revokes it", async () => {
    const repo = memoryRepo();
    const store = createMemoryTrustedShareStore();
    const registered = await registerCeleFindDevice(
      { ownerUserId: "owner_1", deviceClass: "CELEYOU_STANDARD", displayName: "Keys" },
      repo,
      () => new Date("2026-12-24T12:00:00.000Z")
    );
    assert.equal(registered.httpStatus, 200);
    if (registered.httpStatus !== 200) return;
    const deviceId = registered.device.id;

    const preview = await shareCeleFindDevice(
      { ownerUserId: "owner_1", deviceId, trustedUserId: "friend_1", confirm: false },
      repo,
      store
    );
    assert.equal(preview.httpStatus, 200);
    assert.equal(preview.persisted, false);
    assert.equal(preview.preview, true);
    assert.equal(preview.locationCopied, false);
    assert.equal(store.read().length, 0);

    const confirmed = await shareCeleFindDevice(
      { ownerUserId: "owner_1", deviceId, trustedUserId: "friend_1", confirm: true },
      repo,
      store
    );
    assert.equal(confirmed.httpStatus, 200);
    assert.equal(confirmed.persisted, true);
    assert.equal(confirmed.locationCopied, false);
    assert.equal(listCeleFindSharesForTrusted("friend_1", store).length, 1);
    assert.equal(listCeleFindSharesForTrusted("friend_1", store)[0]?.locationStored, false);

    const stranger = await shareCeleFindDevice(
      { ownerUserId: "stranger", deviceId, trustedUserId: "friend_2", confirm: true },
      repo,
      store
    );
    assert.equal(stranger.httpStatus, 404);

    const revoked = await revokeCeleFindDeviceShare(
      { ownerUserId: "owner_1", deviceId, trustedUserId: "friend_1" },
      repo,
      store
    );
    assert.equal(revoked.httpStatus, 200);
    assert.equal(revoked.persisted, true);
    assert.equal(listCeleFindSharesForTrusted("friend_1", store).length, 0);
  });

  it("refuses self-share and location payloads stay out of the share record", async () => {
    const repo = memoryRepo();
    const store = createMemoryTrustedShareStore();
    const registered = await registerCeleFindDevice(
      { ownerUserId: "owner_1", deviceClass: "CELEYOU_STANDARD", displayName: "Bag" },
      repo,
      () => new Date("2026-12-24T12:00:00.000Z")
    );
    if (registered.httpStatus !== 200) return;
    const self = await shareCeleFindDevice(
      { ownerUserId: "owner_1", deviceId: registered.device.id, trustedUserId: "owner_1", confirm: true },
      repo,
      store
    );
    assert.equal(self.httpStatus, 400);
    if (self.httpStatus !== 400) return;
    assert.equal(self.code, "SELF");
    assert.equal(store.read().length, 0);
  });
});
