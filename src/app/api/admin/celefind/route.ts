import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { parsePaginationFromUrl } from "@/lib/pagination";
import { celefindLocationReading } from "@/lib/ecosystem/celefind-devices";

export const dynamic = "force-dynamic";

/** Admin device register. Never returns coordinates. */
export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { page, limit, skip } = parsePaginationFromUrl(req.url);

  try {
    const [total, devices, missingMarks] = await Promise.all([
      prisma.celeFindDevice.count({ where: { status: "ACTIVE" } }),
      prisma.celeFindDevice.findMany({
        where: { status: "ACTIVE" },
        orderBy: { updatedAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          ownerUserId: true,
          deviceClass: true,
          displayName: true,
          status: true,
          updatedAt: true,
        },
      }),
      prisma.celeFindRecoveryMark.count({ where: { status: "MISSING" } }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        liveTracking: false,
        locationStored: false,
        missingMarks,
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
        items: devices.map((device) => ({
          ...device,
          updatedAt: device.updatedAt.toISOString(),
          location: celefindLocationReading(device.deviceClass),
        })),
      },
    });
  } catch {
    return NextResponse.json({
      success: true,
      data: {
        liveTracking: false,
        locationStored: false,
        missingMarks: 0,
        page: 1,
        limit,
        total: 0,
        pages: 1,
        items: [],
        note: "CeleFind device tables are not available in this database. No location is stored.",
      },
    });
  }
}
