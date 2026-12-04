import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import {
  searchAuthorizedQuickActionsAndServices,
  type UniversalSearchResultItem,
} from "@/lib/ecosystem/universal-search";

export const dynamic = "force-dynamic";

/**
 * Permission-aware Universal Ecosystem Search (Phase 10.1E).
 *
 * Searches:
 * - Authorized quick actions & ecosystem services (RBAC-filtered)
 * - Caller's own events (tenant-isolated)
 * - Public marketplace vendors/businesses
 * - Publicly discoverable CeleYou profiles (by displayName/slug ONLY — NEVER
 *   queries raw user email or phone substrings to prevent account enumeration).
 */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await rateLimit(`ecosystem:search:${session.user.id}`, 60, 60);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many search requests" }, { status: 429 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim().slice(0, 80);
  const rawLimit = Number(searchParams.get("limit") ?? 12);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(1, Math.trunc(rawLimit)), 20) : 12;

  if (!q) {
    return NextResponse.json({ success: true, data: { query: "", items: [] } });
  }

  const staticHits = searchAuthorizedQuickActionsAndServices(q, session.user.role);

  const [events, vendors, publicCards] = await Promise.all([
    prisma.event
      .findMany({
        where: {
          organizerId: session.user.id,
          OR: [{ title: { contains: q } }, { hostName: { contains: q } }],
        },
        take: 5,
        orderBy: { updatedAt: "desc" },
        select: { id: true, title: true, status: true },
      })
      .catch(() => []),
    prisma.vendor
      .findMany({
        where: {
          businessName: { contains: q },
        },
        take: 5,
        orderBy: { updatedAt: "desc" },
        select: { id: true, businessName: true, category: true, city: true },
      })
      .catch(() => []),
    prisma.digitalBusinessCard
      .findMany({
        where: {
          isPublished: true,
          deletedAt: null,
          OR: [{ displayName: { contains: q } }, { slug: { contains: q } }],
        },
        take: 5,
        orderBy: { updatedAt: "desc" },
        select: { id: true, displayName: true, slug: true, title: true },
      })
      .catch(() => []),
  ]);

  const items: UniversalSearchResultItem[] = [
    ...staticHits,
    ...events.map((ev) => ({
      id: ev.id,
      kind: "event" as const,
      title: ev.title,
      subtitle: `Event · ${ev.status}`,
      href: `/dashboard/events/${ev.id}`,
    })),
    ...vendors.map((v) => ({
      id: v.id,
      kind: "business" as const,
      title: v.businessName,
      subtitle: [v.category, v.city].filter(Boolean).join(" · ") || "Marketplace Vendor",
      href: `/marketplace?search=${encodeURIComponent(v.businessName)}`,
    })),
    ...publicCards.map((c) => ({
      id: c.id,
      kind: "person" as const,
      title: c.displayName,
      subtitle: c.title ? `${c.title} · /u/${c.slug}` : `/u/${c.slug}`,
      href: `/u/${encodeURIComponent(c.slug)}`,
    })),
  ].slice(0, limit);

  return NextResponse.json({
    success: true,
    data: { query: q, items },
  });
}
