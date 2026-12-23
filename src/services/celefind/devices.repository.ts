/**
 * SQLite persistence for an owner CeleFind device record.
 * Rows store the owner, class, name, ACTIVE or REMOVED, and timestamps.
 * They do not store a location.
 */

import { prisma } from "@/lib/prisma";
import { isCeleFindDeviceClass } from "@/lib/ecosystem/celefind-devices";
import type {
  CeleFindDeviceRecord,
  CeleFindDeviceRepository,
  CeleFindDeviceStatus,
} from "@/services/celefind/devices.service";

const DEVICE_SELECT = {
  id: true,
  ownerUserId: true,
  deviceClass: true,
  displayName: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

function asStatus(value: string): CeleFindDeviceStatus {
  if (value === "ACTIVE" || value === "REMOVED") return value;
  throw new Error("CeleFind device status is invalid.");
}

function toRecord(row: {
  id: string;
  ownerUserId: string;
  deviceClass: string;
  displayName: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): CeleFindDeviceRecord {
  if (!isCeleFindDeviceClass(row.deviceClass)) {
    throw new Error("CeleFind device class is invalid.");
  }
  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    deviceClass: row.deviceClass,
    displayName: row.displayName,
    status: asStatus(row.status),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function createPrismaCeleFindDeviceRepository(): CeleFindDeviceRepository {
  return {
    async create(input): Promise<CeleFindDeviceRecord> {
      const row = await prisma.celeFindDevice.create({
        data: {
          ownerUserId: input.ownerUserId,
          deviceClass: input.deviceClass,
          displayName: input.displayName,
          status: asStatus(input.status),
          createdAt: new Date(input.createdAt),
          updatedAt: new Date(input.updatedAt),
        },
        select: DEVICE_SELECT,
      });
      return toRecord(row);
    },

    async findById(id): Promise<CeleFindDeviceRecord | null> {
      const row = await prisma.celeFindDevice.findUnique({
        where: { id },
        select: DEVICE_SELECT,
      });
      return row ? toRecord(row) : null;
    },

    async listActive(ownerUserId, query): Promise<CeleFindDeviceRecord[]> {
      const rows = await prisma.celeFindDevice.findMany({
        where: { ownerUserId, status: "ACTIVE" },
        orderBy: { updatedAt: "desc" },
        skip: query.skip,
        take: query.take,
        select: DEVICE_SELECT,
      });
      return rows.map(toRecord);
    },

    async countActive(ownerUserId): Promise<number> {
      return prisma.celeFindDevice.count({
        where: { ownerUserId, status: "ACTIVE" },
      });
    },

    async setRemoved(id, updatedAt): Promise<CeleFindDeviceRecord> {
      const row = await prisma.celeFindDevice.update({
        where: { id },
        data: { status: "REMOVED", updatedAt: new Date(updatedAt) },
        select: DEVICE_SELECT,
      });
      return toRecord(row);
    },

    async setOwner(id, ownerUserId, updatedAt): Promise<CeleFindDeviceRecord> {
      const row = await prisma.celeFindDevice.update({
        where: { id },
        data: { ownerUserId, updatedAt: new Date(updatedAt) },
        select: DEVICE_SELECT,
      });
      return toRecord(row);
    },
  };
}
