import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  CELEFIND_DEVICE_CLASSES,
  celefindLocationReading,
} from "@/lib/ecosystem/celefind-devices";
import { celefindCopy } from "@/lib/ecosystem/celefind";
import {
  CELEFIND_DEVICE_PAGE_SIZE,
  CELEFIND_DEVICE_STORED_FIELDS,
  CELEFIND_UNAVAILABLE_REQUESTS,
  deviceActorId,
  deviceRequestHasLocation,
  listCeleFindDevices,
  refuseCeleFindDeviceRequest,
  registerCeleFindDevice,
  removeCeleFindDevice,
  transferCeleFindDevice,
  type CeleFindDeviceRecord,
  type CeleFindDeviceRepository,
} from "../devices.service";

const BANNED_COLUMNS = ["latitude", "longitude", "accuracy", "battery", "lastSeen", "last_seen"];

function failureCode(result: object): string | undefined {
  if (!("code" in result)) return undefined;
  return typeof result.code === "string" ? result.code : undefined;
}

function memoryRepo(): CeleFindDeviceRepository & {
  devices: CeleFindDeviceRecord[];
  writes: number;
} {
  const devices: CeleFindDeviceRecord[] = [];
  let seq = 0;
  let writes = 0;
  return {
    devices,
    get writes() {
      return writes;
    },
    async create(input) {
      writes += 1;
      const stored: CeleFindDeviceRecord = {
        id: `device_${++seq}`,
        ownerUserId: input.ownerUserId,
        deviceClass: input.deviceClass,
        displayName: input.displayName,
        status: input.status,
        createdAt: input.createdAt,
        updatedAt: input.updatedAt,
      };
      devices.push(stored);
      return stored;
    },
    async findById(id) {
      return devices.find((device) => device.id === id) ?? null;
    },
    async countActive(ownerUserId) {
      return devices.filter((device) => device.ownerUserId === ownerUserId && device.status === "ACTIVE").length;
    },
    async listActive(ownerUserId, query) {
      return devices
        .filter((device) => device.ownerUserId === ownerUserId && device.status === "ACTIVE")
        .slice()
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0))
        .slice(query.skip, query.skip + query.take);
    },
    async setRemoved(id, updatedAt) {
      writes += 1;
      const index = devices.findIndex((device) => device.id === id);
      const current = index >= 0 ? devices[index] : null;
      if (!current) throw new Error("CeleFind device is missing.");
      const stored: CeleFindDeviceRecord = {
        id: current.id,
        ownerUserId: current.ownerUserId,
        deviceClass: current.deviceClass,
        displayName: current.displayName,
        status: "REMOVED",
        createdAt: current.createdAt,
        updatedAt,
      };
      devices[index] = stored;
      return stored;
    },
    async setOwner(id, ownerUserId, updatedAt) {
      writes += 1;
      const index = devices.findIndex((device) => device.id === id);
      const current = index >= 0 ? devices[index] : null;
      if (!current) throw new Error("CeleFind device is missing.");
      const stored: CeleFindDeviceRecord = {
        id: current.id,
        ownerUserId,
        deviceClass: current.deviceClass,
        displayName: current.displayName,
        status: current.status,
        createdAt: current.createdAt,
        updatedAt,
      };
      devices[index] = stored;
      return stored;
    },
  };
}

function clock(stamps: string[]) {
  let index = 0;
  return () => new Date(stamps[Math.min(index++, stamps.length - 1)]!);
}

function storedKeys(record: CeleFindDeviceRecord | undefined) {
  return Object.keys(record ?? {}).sort();
}

describe("CeleFind device records", () => {
  it("registers the caller's device without a location and lists only that owner's active rows", async () => {
    const repo = memoryRepo();
    const now = clock(["2026-12-10T12:00:00.000Z", "2026-12-10T12:05:00.000Z"]);

    const unknown = await registerCeleFindDevice(
      { ownerUserId: "owner_1", deviceClass: "FIND_MY", displayName: "Nope" },
      repo,
      now
    );
    assert.equal(unknown.httpStatus, 400);
    assert.equal(unknown.persisted, false);
    assert.equal(failureCode(unknown), "INVALID_CLASS");
    assert.equal(repo.writes, 0);
    assert.equal(repo.devices.length, 0);

    const blank = await registerCeleFindDevice(
      { ownerUserId: "owner_1", deviceClass: "KEY_TRACKER", displayName: "   " },
      repo,
      now
    );
    assert.equal(failureCode(blank), "INVALID_NAME");
    assert.equal(blank.persisted, false);
    assert.equal(repo.writes, 0);

    const registered = await registerCeleFindDevice(
      {
        ownerUserId: "owner_1",
        deviceClass: "KEY_TRACKER",
        displayName: "  House keys  ",
        latitude: 5.6,
        longitude: -0.18,
        accuracy: 12,
        battery: 80,
        lastSeen: "2026-12-10T12:00:00.000Z",
      } as { ownerUserId: string; deviceClass: string; displayName: string },
      repo,
      now
    );
    assert.equal(registered.httpStatus, 200);
    assert.equal(registered.persisted, true);
    assert.equal(registered.locationStored, false);
    assert.equal(registered.liveTracking, false);
    assert.equal(registered.device?.displayName, "House keys");
    assert.equal(registered.device?.ownerUserId, "owner_1");
    assert.equal(registered.device?.status, "ACTIVE");
    assert.equal(registered.device?.deviceClass, "KEY_TRACKER");
    assert.deepEqual(registered.device?.location, celefindLocationReading("KEY_TRACKER"));
    assert.equal(registered.device?.location.available, false);
    assert.equal(registered.device?.location.latitude, null);
    assert.equal(registered.device?.location.longitude, null);
    assert.equal(registered.device?.location.source, "UNAVAILABLE");
    assert.deepEqual(storedKeys(repo.devices[0]), [...CELEFIND_DEVICE_STORED_FIELDS].sort());
    for (const column of BANNED_COLUMNS) {
      assert.equal(column in (repo.devices[0] ?? {}), false);
    }

    await registerCeleFindDevice(
      { ownerUserId: "owner_2", deviceClass: "CELEYOU_STANDARD", displayName: "Other card" },
      repo,
      now
    );

    const listed = await listCeleFindDevices("owner_1", repo);
    assert.equal(listed.devices.length, 1);
    assert.equal(listed.devices[0]?.id, "device_1");
    assert.equal(listed.locationStored, false);
    assert.deepEqual(listed.devices[0]?.location, celefindLocationReading("KEY_TRACKER"));
    for (const item of CELEFIND_DEVICE_CLASSES) {
      assert.deepEqual(listed.classes[item.id], celefindLocationReading(item.id));
      assert.equal(listed.classes[item.id].available, false);
      assert.equal(listed.classes[item.id].latitude, null);
      assert.equal(listed.classes[item.id].longitude, null);
      assert.equal(listed.classes[item.id].source, "UNAVAILABLE");
    }

    const empty = await listCeleFindDevices("owner_3", repo);
    assert.equal(empty.devices.length, 0);
    assert.equal(Object.keys(empty.classes).length, CELEFIND_DEVICE_CLASSES.length);
  });

  it("returns one page of active devices and clamps a page past the end", async () => {
    const repo = memoryRepo();
    let tick = 0;
    const total = CELEFIND_DEVICE_PAGE_SIZE + 1;
    for (let index = 0; index < total; index += 1) {
      const registered = await registerCeleFindDevice(
        { ownerUserId: "owner_1", deviceClass: "CELEYOU_STANDARD", displayName: `Device ${index}` },
        repo,
        () => new Date(Date.UTC(2026, 0, 1, 0, tick++))
      );
      assert.equal(registered.httpStatus, 200);
      assert.equal(registered.device?.location.available, false);
      assert.equal(registered.device?.location.latitude, null);
    }

    const first = await listCeleFindDevices("owner_1", repo, { page: 1 });
    assert.equal(first.total, total);
    assert.equal(first.pages, 2);
    assert.equal(first.page, 1);
    assert.equal(first.limit, CELEFIND_DEVICE_PAGE_SIZE);
    assert.equal(first.devices.length, CELEFIND_DEVICE_PAGE_SIZE);
    assert.equal(first.devices[0]?.displayName, `Device ${total - 1}`);
    assert.equal(first.liveTracking, false);
    assert.equal(first.locationStored, false);
    assert.equal(first.devices[0]?.location.latitude, null);
    assert.equal(first.devices[0]?.location.longitude, null);

    const last = await listCeleFindDevices("owner_1", repo, { page: "99" });
    assert.equal(last.page, 2);
    assert.equal(last.devices.length, 1);
    assert.equal(last.devices[0]?.displayName, "Device 0");
    assert.equal(last.locationStored, false);

    const empty = await listCeleFindDevices("owner_2", repo, { page: 3 });
    assert.equal(empty.total, 0);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.devices.length, 0);
  });

  it("removes an owned device from the active list and does not invent a location", async () => {
    const repo = memoryRepo();
    const now = clock(["2026-12-10T12:00:00.000Z", "2026-12-10T13:00:00.000Z"]);
    const registered = await registerCeleFindDevice(
      { ownerUserId: "owner_1", deviceClass: "CELEYOU_STANDARD", displayName: "Studio card" },
      repo,
      now
    );
    const deviceId = registered.device?.id;
    assert.equal(registered.device?.location.reason, celefindLocationReading("CELEYOU_STANDARD").reason);
    assert.match(registered.device?.location.reason ?? "", /no tracking hardware/i);

    const stranger = await removeCeleFindDevice(
      { ownerUserId: "owner_2", deviceId },
      repo,
      now
    );
    assert.equal(stranger.httpStatus, 404);
    assert.equal(failureCode(stranger), "NOT_OWNED");
    assert.equal(stranger.persisted, false);
    assert.equal(repo.devices[0]?.status, "ACTIVE");

    const removed = await removeCeleFindDevice({ ownerUserId: "owner_1", deviceId }, repo, now);
    assert.equal(removed.httpStatus, 200);
    assert.equal(removed.persisted, true);
    assert.equal(removed.device?.status, "REMOVED");
    assert.equal(removed.locationStored, false);
    assert.equal(repo.devices[0]?.status, "REMOVED");
    assert.equal(repo.devices[0]?.ownerUserId, "owner_1");
    assert.deepEqual(storedKeys(repo.devices[0]), [...CELEFIND_DEVICE_STORED_FIELDS].sort());

    const again = await removeCeleFindDevice({ ownerUserId: "owner_1", deviceId }, repo, now);
    assert.equal(again.idempotentReplay, true);
    assert.equal(again.persisted, false);
    assert.equal(repo.writes, 2);

    const listed = await listCeleFindDevices("owner_1", repo);
    assert.equal(listed.devices.length, 0);
    assert.equal(deviceRequestHasLocation({ deviceId, latitude: 1 }), true);
    assert.equal(deviceRequestHasLocation({ deviceId, last_seen: "accra" }), true);
    assert.equal(deviceRequestHasLocation({ deviceId, battery: 10 }), true);
    assert.equal(deviceRequestHasLocation({ deviceId }), false);
  });

  it("previews a transfer without writing and changes only the owner after boolean confirm", async () => {
    const repo = memoryRepo();
    const now = clock([
      "2026-12-10T12:00:00.000Z",
      "2026-12-10T14:00:00.000Z",
      "2026-12-10T15:00:00.000Z",
    ]);
    const registered = await registerCeleFindDevice(
      { ownerUserId: "owner_1", deviceClass: "LUGGAGE_TRACKER", displayName: "Cabin bag" },
      repo,
      now
    );
    const deviceId = registered.device?.id ?? "";
    const before = { ...repo.devices[0]! };
    assert.equal(repo.writes, 1);

    for (const confirm of [undefined, false, "true", 1, null]) {
      const preview = await transferCeleFindDevice(
        { ownerUserId: "owner_1", deviceId, recipientUserId: " owner_2 ", confirm },
        repo,
        now
      );
      assert.equal(preview.httpStatus, 200);
      assert.equal(preview.persisted, false);
      assert.equal(preview.preview, true);
      assert.equal(preview.locationCopied, false);
      assert.equal(preview.locationStored, false);
      assert.equal(preview.recipientUserId, "owner_2");
      assert.equal(preview.device?.ownerUserId, "owner_1");
      assert.equal(preview.device?.location.available, false);
      assert.equal(preview.device?.location.latitude, null);
    }
    assert.equal(repo.writes, 1);
    assert.deepEqual(repo.devices[0], before);

    const same = await transferCeleFindDevice(
      { ownerUserId: "owner_1", deviceId, recipientUserId: "owner_1", confirm: true },
      repo,
      now
    );
    assert.equal(failureCode(same), "INVALID_RECIPIENT");
    assert.equal(same.persisted, false);
    assert.equal(same.preview, false);

    const empty = await transferCeleFindDevice(
      { ownerUserId: "owner_1", deviceId, recipientUserId: "  ", confirm: true },
      repo,
      now
    );
    assert.equal(failureCode(empty), "INVALID_RECIPIENT");
    assert.equal(repo.writes, 1);

    const stranger = await transferCeleFindDevice(
      { ownerUserId: "owner_9", deviceId, recipientUserId: "owner_2", confirm: true },
      repo,
      now
    );
    assert.equal(stranger.httpStatus, 404);
    assert.equal(failureCode(stranger), "NOT_OWNED");
    assert.equal(stranger.persisted, false);
    assert.equal(repo.devices[0]?.ownerUserId, "owner_1");

    const moved = await transferCeleFindDevice(
      { ownerUserId: "owner_1", deviceId, recipientUserId: "owner_2", confirm: true },
      repo,
      now
    );
    assert.equal(moved.httpStatus, 200);
    assert.equal(moved.persisted, true);
    assert.equal(moved.preview, false);
    assert.equal(moved.locationCopied, false);
    assert.equal(moved.locationStored, false);
    assert.equal(repo.devices.length, 1);
    assert.equal(repo.devices[0]?.ownerUserId, "owner_2");
    assert.equal(repo.devices[0]?.deviceClass, before.deviceClass);
    assert.equal(repo.devices[0]?.displayName, before.displayName);
    assert.equal(repo.devices[0]?.status, "ACTIVE");
    assert.equal(repo.devices[0]?.createdAt, before.createdAt);
    assert.equal(repo.devices[0]?.updatedAt, "2026-12-10T14:00:00.000Z");
    assert.deepEqual(storedKeys(repo.devices[0]), [...CELEFIND_DEVICE_STORED_FIELDS].sort());
    assert.equal("latitude" in (repo.devices[0] ?? {}), false);

    const oldList = await listCeleFindDevices("owner_1", repo);
    const newList = await listCeleFindDevices("owner_2", repo);
    assert.equal(oldList.devices.length, 0);
    assert.equal(newList.devices.length, 1);
    assert.equal(newList.devices[0]?.location.available, false);
    assert.equal(newList.devices[0]?.location.longitude, null);
    assert.equal(repo.writes, 2);
  });

  it("returns sound, battery, proximity, geofence, and certified networks as unavailable without writing", async () => {
    const repo = memoryRepo();
    const registered = await registerCeleFindDevice(
      { ownerUserId: "owner_1", deviceClass: "GPS_ACCESSORY", displayName: "Tag" },
      repo
    );
    const before = JSON.stringify(repo.devices);
    const writes = repo.writes;
    for (const request of CELEFIND_UNAVAILABLE_REQUESTS) {
      const result = refuseCeleFindDeviceRequest(request);
      assert.equal(result.available, false);
      assert.equal(result.persisted, false);
      assert.equal(result.locationStored, false);
      assert.equal(result.liveTracking, false);
      assert.equal(result.source, "UNAVAILABLE");
      assert.equal(result.httpStatus, 200);
    }
    assert.equal(JSON.stringify(repo.devices), before);
    assert.equal(repo.writes, writes);
    assert.equal(registered.device?.location.available, false);
    assert.equal(deviceActorId(null), null);
    assert.equal(deviceActorId("  "), null);
    assert.equal(deviceActorId("owner_1"), "owner_1");
    await assert.rejects(() => listCeleFindDevices(" ", repo), /signed-in owner/);
    await assert.rejects(
      () => registerCeleFindDevice({ ownerUserId: "", deviceClass: "KEY_TRACKER", displayName: "Keys" }, repo),
      /signed-in owner/
    );
    assert.equal(repo.writes, writes);
  });

  it("keeps the stored model, dashboard, and passive-card wording free of a location", () => {
    const schema = readFileSync(new URL("../../../../prisma/schema.prisma", import.meta.url), "utf8");
    const migration = readFileSync(
      new URL("../../../../prisma/migrations/20261210220000_celefind_devices/migration.sql", import.meta.url),
      "utf8"
    );
    const repository = readFileSync(new URL("../devices.repository.ts", import.meta.url), "utf8");
    const page = readFileSync(new URL("../../../app/dashboard/celefind/page.tsx", import.meta.url), "utf8");
    const panel = readFileSync(
      new URL("../../../components/ecosystem/celefind-devices-panel.tsx", import.meta.url),
      "utf8"
    );
    const shell = readFileSync(new URL("../../../lib/ecosystem/shell-catalog.ts", import.meta.url), "utf8");
    const model = schema.match(/model CeleFindDevice \{([\s\S]*?)\n\}/);
    assert.ok(model, "CeleFindDevice model");
    const modelBody = model[1] ?? "";
    for (const field of ["ownerUserId", "deviceClass", "displayName", "status", "createdAt", "updatedAt"]) {
      assert.match(modelBody, new RegExp(`\\b${field}\\b`));
      assert.match(migration, new RegExp(`"${field}"`));
    }
    for (const column of BANNED_COLUMNS) {
      assert.equal(modelBody.toLowerCase().includes(column.toLowerCase()), false, column);
      assert.equal(migration.toLowerCase().includes(column.toLowerCase()), false, column);
      assert.equal(repository.toLowerCase().includes(column.toLowerCase()), false, column);
    }
    for (const item of CELEFIND_DEVICE_CLASSES) {
      assert.match(migration, new RegExp(`'${item.id}'`));
    }
    assert.match(migration, /ACTIVE/);
    assert.match(migration, /REMOVED/);
    assert.match(repository, /status: "ACTIVE"/);
    assert.match(repository, /status: "REMOVED"/);
    assert.match(repository, /ownerUserId/);
    assert.equal(repository.includes("latitude:"), false);

    const rendered = page.slice(page.indexOf("return ("));
    assert.ok(rendered.indexOf("<CeleFindDevicesPanel") > rendered.indexOf("<CeleFindRecoveryPanel"));
    assert.match(page, /devicesEmpty/);
    assert.match(page, /passiveNotTracker/);
    assert.match(page, /standardCard/);
    assert.match(page, /\/dashboard\/celefind/);
    assert.match(page, /listCeleFindRecovery/);
    assert.match(page, /listCeleFindDevices/);
    assert.match(panel, /min-h-11/);
    assert.match(panel, /min-w-11/);
    assert.equal(/\blatitude\b|\blongitude\b|leaflet|mapbox|google\.maps/i.test(page), false);
    assert.equal(/\blatitude\b|\blongitude\b|leaflet|mapbox|google\.maps/i.test(panel), false);
    assert.equal(panel.includes("live GPS"), false);
    assert.match(shell, /A passive card is not a live tracker/);
    assert.match(shell, /webPath: "\/dashboard\/celefind"/);
    assert.match(celefindCopy("passiveNotTracker", "en"), /not a live tracker/);
    assert.match(celefindCopy("standardCard", "en"), /standard passive card/i);
  });
});
