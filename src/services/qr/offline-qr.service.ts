import { prisma } from "@/lib/prisma";
import { generateToken } from "@/lib/utils";
import type { QrScanResult } from "@prisma/client";
import { QR_TYPES } from "@/lib/qr/qr-types";
import { ensureGuestManualCode } from "@/lib/qr/manual-code";
import { sha256Hex } from "@/lib/crypto/sha256-hex";

export class OfflineQrService {
  async verifyDeviceAccess(deviceId: string, userId: string) {
    const device = await prisma.offlineDevice.findUnique({ where: { id: deviceId } });
    if (!device) throw new Error("Device not found");
    if (device.userId !== userId) throw new Error("You do not have access to this device");
    return device;
  }

  async registerDevice(eventId: string, userId: string, deviceName: string) {
    const deviceToken = generateToken(32);
    return prisma.offlineDevice.create({
      data: { eventId, userId, deviceName, deviceToken, isAuthorized: true },
    });
  }

  async syncEventData(eventId: string) {
    const OFFLINE_SYNC_CAP = 5000;
    const guests = await prisma.guest.findMany({
      where: { eventId },
      select: {
        id: true,
        name: true,
        status: true,
        manualCode: true,
        qrCodes: {
          where: { type: QR_TYPES.GUEST_ADMISSION, isRevoked: false },
          select: { token: true },
          take: 1,
        },
      },
      // Hard safety cap. Offline packages are per-event; extreme lists stay bounded.
      take: OFFLINE_SYNC_CAP,
      orderBy: { createdAt: "asc" },
    });

    const guestRows = [];
    for (const g of guests) {
      let manualCode = g.manualCode;
      if (!manualCode) {
        try {
          manualCode = await ensureGuestManualCode(g.id);
        } catch {
          manualCode = null;
        }
      }
      const admissionToken = g.qrCodes[0]?.token ?? null;
      if (!admissionToken && !manualCode) continue;
      guestRows.push({
        id: g.id,
        name: g.name,
        qrToken: admissionToken ? sha256Hex(admissionToken) : null,
        manualCode,
        status: g.status,
      });
    }

    const ticketQrs = await prisma.qrCode.findMany({
      where: { eventId, type: QR_TYPES.TICKET, isRevoked: false },
      include: { ticket: { select: { id: true, name: true, status: true } } },
      take: OFFLINE_SYNC_CAP,
      orderBy: { createdAt: "asc" },
    });

    const tickets = ticketQrs
      .filter((q) => q.ticket)
      .map((q) => ({
        id: q.ticket!.id,
        name: q.ticket!.name,
        qrToken: sha256Hex(q.token),
        status: q.ticket!.status,
      }));

    return {
      eventId,
      syncedAt: new Date().toISOString(),
      tokenScheme: "sha256" as const,
      guests: guestRows,
      tickets,
      /** True when either list hit the hard safety cap and may be incomplete. */
      truncated: guests.length >= OFFLINE_SYNC_CAP || ticketQrs.length >= OFFLINE_SYNC_CAP,
      checksum: generateToken(16),
    };
  }

  async recordOfflineCheckin(
    deviceId: string,
    qrToken: string,
    result: QrScanResult,
    guestId?: string,
    ticketId?: string
  ) {
    return prisma.offlineCheckin.create({
      data: { deviceId, qrToken, result, guestId, ticketId, synced: false },
    });
  }

  async syncCheckins(deviceId: string) {
    const device = await prisma.offlineDevice.findUnique({ where: { id: deviceId } });
    if (!device) throw new Error("Device not found");

    const pending = await prisma.offlineCheckin.findMany({
      where: { deviceId, synced: false },
    });

    let synced = 0;
    let conflicts = 0;

    for (const checkin of pending) {
      const qrCode = await prisma.qrCode.findUnique({
        where: { token: checkin.qrToken },
        include: { scans: { where: { result: "VALID" }, take: 1 } },
      });

      if (!qrCode) {
        conflicts++;
        continue;
      }

      if (qrCode.scans.length > 0 && checkin.result === "VALID") {
        conflicts++;
        await prisma.offlineCheckin.update({
          where: { id: checkin.id },
          data: { synced: true, syncedAt: new Date() },
        });
        continue;
      }

      if (checkin.result === "VALID") {
        await prisma.qrScan.create({
          data: {
            eventId: qrCode.eventId,
            qrCodeId: qrCode.id,
            guestId: checkin.guestId ?? qrCode.guestId,
            ticketId: checkin.ticketId ?? qrCode.ticketId,
            scannedBy: device.userId,
            result: "VALID",
          },
        });

        if (qrCode.guestId) {
          await prisma.guest.update({
            where: { id: qrCode.guestId },
            data: { status: "CHECKED_IN" },
          });
        }
        if (qrCode.ticketId) {
          const offer = await prisma.ticket.findUnique({
            where: { id: qrCode.ticketId },
            select: { orders: { select: { id: true }, take: 1 } },
          });
          if (offer && offer.orders.length === 0) {
            await prisma.ticket.update({
              where: { id: qrCode.ticketId },
              data: { status: "USED" },
            });
          }
        }
      }

      await prisma.offlineCheckin.update({
        where: { id: checkin.id },
        data: { synced: true, syncedAt: new Date() },
      });
      synced++;
    }

    await prisma.offlineSyncLog.create({
      data: {
        deviceId,
        action: "SYNC_CHECKINS",
        records: synced,
        conflicts,
      },
    });

    await prisma.offlineDevice.update({
      where: { id: deviceId },
      data: { lastSyncAt: new Date() },
    });

    return { synced, conflicts, pending: pending.length - synced - conflicts };
  }

  async bulkRecordCheckins(
    deviceId: string,
    checkins: { qrToken: string; result: QrScanResult; guestId?: string; ticketId?: string }[]
  ) {
    const created = [];
    for (const c of checkins) {
      const row = await this.recordOfflineCheckin(deviceId, c.qrToken, c.result, c.guestId, c.ticketId);
      created.push(row);
    }
    return created;
  }
}

export const offlineQrService = new OfflineQrService();
