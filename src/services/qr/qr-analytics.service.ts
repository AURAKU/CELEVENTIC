import { prisma } from "@/lib/prisma";
import { paginatedResult, parsePaginationFromUrl } from "@/lib/pagination";
import { seatDisplayName, tableDisplayName } from "@/lib/seating/seating-types";
import { pickSeatingAssignment } from "@/lib/seating/assignment-pick";
import type { Prisma, QrScanResult } from "@prisma/client";

/** Cap today's valid-scan rows used for the hourly chart so a busy gate cannot OOM the process. */
const HOURLY_CHECKIN_SAMPLE_LIMIT = 5_000;

function formatSeatNumber(
  assignment: { tableNumber: string; seatLabel: string | null } | null | undefined
): string | null {
  if (!assignment) return null;
  const parts: string[] = [];
  if (assignment.tableNumber?.trim()) {
    parts.push(tableDisplayName(assignment.tableNumber));
  }
  if (assignment.seatLabel?.trim()) {
    parts.push(seatDisplayName(assignment.seatLabel));
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

type ScanGuestShape = {
  id: string;
  name: string;
  invitation?: { name: string } | null;
  seatingAssignments?: Array<{
    tableNumber: string;
    seatLabel: string | null;
    seatingPlan?: { planType?: string | null } | null;
  }>;
} | null;

type ScanTicketShape = { id: string; name: string } | null;

type ScanQrShape = {
  guest?: ScanGuestShape;
  ticket?: ScanTicketShape;
} | null;

function resolveScanIdentity(s: {
  guest: ScanGuestShape;
  ticket: ScanTicketShape;
  qrCode?: ScanQrShape;
}) {
  const guest = s.guest ?? s.qrCode?.guest ?? null;
  const ticket = s.ticket ?? s.qrCode?.ticket ?? null;
  const invitationName = guest?.invitation?.name?.trim() || null;
  const guestName = guest?.name?.trim() || null;
  const ticketName = ticket?.name?.trim() || null;
  const displayName =
    guestName || invitationName || ticketName || null;
  const seatNumber = formatSeatNumber(pickSeatingAssignment(guest?.seatingAssignments));

  return {
    guestId: guest?.id ?? null,
    guestName: guestName ?? undefined,
    invitationName: invitationName ?? undefined,
    ticketName: ticketName ?? undefined,
    displayName: displayName ?? "Unknown guest",
    seatNumber,
  };
}

const seatingSelect = {
  tableNumber: true,
  seatLabel: true,
  seatingPlan: { select: { planType: true } },
} as const;

const scanHistoryInclude = {
  guest: {
    select: {
      id: true,
      name: true,
      invitation: { select: { name: true } },
      seatingAssignments: { select: seatingSelect },
    },
  },
  ticket: { select: { id: true, name: true } },
  scanner: { select: { id: true, name: true } },
  qrCode: {
    select: {
      guest: {
        select: {
          id: true,
          name: true,
          invitation: { select: { name: true } },
          seatingAssignments: { select: seatingSelect },
        },
      },
      ticket: { select: { id: true, name: true } },
    },
  },
} as const;

export class QrAnalyticsService {
  async getScanHistory(eventId: string, url: string) {
    const { page, limit, skip } = parsePaginationFromUrl(url);
    const { searchParams } = new URL(url);
    const q = (searchParams.get("q") ?? searchParams.get("search") ?? "").trim();

    const where: Prisma.QrScanWhereInput = { eventId };
    if (q) {
      where.OR = [
        { guest: { name: { contains: q } } },
        { guest: { invitation: { name: { contains: q } } } },
        { guest: { seatingAssignments: { some: { seatLabel: { contains: q } } } } },
        { guest: { seatingAssignments: { some: { tableNumber: { contains: q } } } } },
        { guest: { manualCode: { contains: q } } },
        { ticket: { name: { contains: q } } },
        { gate: { contains: q } },
        { qrCode: { guest: { name: { contains: q } } } },
        { qrCode: { guest: { invitation: { name: { contains: q } } } } },
        { qrCode: { guest: { seatingAssignments: { some: { seatLabel: { contains: q } } } } } },
        { qrCode: { guest: { seatingAssignments: { some: { tableNumber: { contains: q } } } } } },
        { qrCode: { ticket: { name: { contains: q } } } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.qrScan.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: scanHistoryInclude,
      }),
      prisma.qrScan.count({ where }),
    ]);

    return paginatedResult(
      items.map((s) => {
        const identity = resolveScanIdentity(s);
        return {
          id: s.id,
          result: s.result,
          status: mapResultToDisplay(s.result),
          guestId: identity.guestId,
          guestName: identity.guestName,
          invitationName: identity.invitationName,
          ticketName: identity.ticketName,
          displayName: identity.displayName,
          seatNumber: identity.seatNumber,
          scannerName: s.scanner?.name,
          gate: s.gate,
          deviceInfo: s.deviceInfo,
          createdAt: s.createdAt,
        };
      }),
      total,
      page,
      limit
    );
  }

  async getEventStats(eventId: string) {
    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);

    const [
      totalScans,
      validScans,
      duplicateAttempts,
      failedScans,
      uniqueQrCodes,
      guestTotal,
      guestCheckedIn,
      ticketTotal,
      ticketUsed,
      ticketPaid,
      hourlyRaw,
      deviceRaw,
    ] = await Promise.all([
      prisma.qrScan.count({ where: { eventId } }),
      prisma.qrScan.count({ where: { eventId, result: "VALID" } }),
      prisma.qrScan.count({ where: { eventId, result: "ALREADY_USED" } }),
      prisma.qrScan.count({
        where: { eventId, result: { in: ["INVALID", "EXPIRED", "WRONG_EVENT"] } },
      }),
      prisma.qrScan.groupBy({
        by: ["qrCodeId"],
        where: { eventId, qrCodeId: { not: null }, result: "VALID" },
      }),
      prisma.guest.count({ where: { eventId } }),
      prisma.guest.count({ where: { eventId, status: "CHECKED_IN" } }),
      prisma.ticket.count({ where: { eventId } }),
      prisma.ticket.count({ where: { eventId, status: "USED" } }),
      prisma.ticket.count({ where: { eventId, status: "PAID" } }),
      prisma.qrScan.findMany({
        where: { eventId, result: "VALID", createdAt: { gte: dayStart } },
        select: { createdAt: true },
        orderBy: { createdAt: "asc" },
        take: HOURLY_CHECKIN_SAMPLE_LIMIT,
      }),
      prisma.qrScan.findMany({
        where: { eventId, deviceInfo: { not: null } },
        select: { deviceInfo: true },
        take: 500,
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const totalPasses = guestTotal + ticketTotal;
    const checkedIn = guestCheckedIn + ticketUsed;
    const pending = Math.max(0, totalPasses - checkedIn);
    const attendanceRate = totalPasses > 0 ? Math.round((checkedIn / totalPasses) * 100) : 0;
    const ticketConversionRate =
      ticketTotal > 0 ? Math.round((ticketPaid / ticketTotal) * 100) : 0;

    const checkInsByHour = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      count: hourlyRaw.filter((s) => s.createdAt.getHours() === hour).length,
    }));

    const deviceCounts: Record<string, number> = {};
    for (const row of deviceRaw) {
      let label = "unknown";
      if (row.deviceInfo) {
        try {
          const parsed = JSON.parse(row.deviceInfo) as { ua?: string };
          const ua = parsed.ua ?? "";
          if (/mobile|android|iphone/i.test(ua)) label = "mobile";
          else if (/tablet|ipad/i.test(ua)) label = "tablet";
          else label = "desktop";
        } catch {
          label = "unknown";
        }
      }
      deviceCounts[label] = (deviceCounts[label] ?? 0) + 1;
    }

    return {
      totalScans,
      uniqueScans: uniqueQrCodes.length,
      validScans,
      duplicateAttempts,
      failedScans,
      totalPasses,
      checkedIn,
      pending,
      attendanceRate,
      ticketConversionRate,
      checkInsByHour,
      devices: deviceCounts,
      lastUpdated: now.toISOString(),
    };
  }

  async getFailedScans(eventId: string, url: string) {
    const { page, limit, skip } = parsePaginationFromUrl(url);
    const where = {
      eventId,
      result: { in: ["INVALID", "EXPIRED", "WRONG_EVENT", "ALREADY_USED"] as QrScanResult[] },
    };

    const [items, total] = await Promise.all([
      prisma.qrScan.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          result: true,
          gate: true,
          deviceInfo: true,
          createdAt: true,
          guest: { select: { name: true } },
          ticket: { select: { name: true } },
        },
      }),
      prisma.qrScan.count({ where }),
    ]);

    return paginatedResult(items, total, page, limit);
  }
}

function mapResultToDisplay(result: QrScanResult) {
  switch (result) {
    case "VALID":
      return "checked_in";
    case "ALREADY_USED":
      return "duplicate_scan";
    case "EXPIRED":
      return "expired";
    case "WRONG_EVENT":
      return "wrong_event";
    default:
      return "invalid";
  }
}

export const qrAnalyticsService = new QrAnalyticsService();
