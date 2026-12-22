import { NextResponse } from "next/server";
import { discoveryService } from "@/services/discovery/discovery.service";
import { parsePaginationFromUrl, PUBLIC_GRID_LIMIT } from "@/lib/pagination";
import { EVENT_TYPES } from "@/lib/constants";
import type { BillboardWhen } from "@/lib/discovery/billboard-visibility";

const EVENT_TYPE_VALUES = new Set<string>(EVENT_TYPES.map((item) => item.value));

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const { page, limit } = parsePaginationFromUrl(req.url, {
    limit: PUBLIC_GRID_LIMIT,
    maxLimit: PUBLIC_GRID_LIMIT,
  });
  const type = params.get("type") ?? "";
  const whenParam = params.get("when");
  const when: BillboardWhen | undefined =
    whenParam === "upcoming" || whenParam === "all" || whenParam === "date" ? whenParam : undefined;
  const date = params.get("date") ?? undefined;
  const q = (params.get("q") ?? "").trim().slice(0, 80);

  const result = await discoveryService.discover({
    city: params.get("city") ?? undefined,
    country: params.get("country") ?? undefined,
    eventType: EVENT_TYPE_VALUES.has(type) ? type : undefined,
    q: q || undefined,
    when,
    date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined,
    latitude: params.get("lat") ? parseFloat(params.get("lat")!) : undefined,
    longitude: params.get("lng") ? parseFloat(params.get("lng")!) : undefined,
    radiusKm: params.get("radius") ? parseInt(params.get("radius")!, 10) : undefined,
    page,
    limit,
  });

  return NextResponse.json({
    success: true,
    data: {
      ...result,
      events: result.items,
    },
  });
}
