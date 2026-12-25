import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { creatorServices } from "@/services/creators";
import { assertValidShareBps } from "@/lib/creators/commission";
import { randomUUID } from "node:crypto";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const items = await creatorServices.store.listAgreements();
  return NextResponse.json({ success: true, data: items });
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  try {
    assertValidShareBps(Number(body.creatorShareBps), Number(body.platformShareBps));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid shares" }, { status: 400 });
  }
  const isActive = body.isActive !== false;
  const saved = await creatorServices.store.saveAgreement({
    id: typeof body.id === "string" ? body.id : randomUUID(),
    creatorShareBps: Number(body.creatorShareBps),
    platformShareBps: Number(body.platformShareBps),
    holdDays: Number(body.holdDays ?? 7),
    isActive,
    proposedForFounderReview: isActive ? false : Boolean(body.proposedForFounderReview),
    effectiveFrom: body.effectiveFrom ? new Date(body.effectiveFrom) : new Date(),
    effectiveTo: body.effectiveTo ? new Date(body.effectiveTo) : null,
    templateId: typeof body.templateId === "string" && body.templateId.trim() ? body.templateId.trim() : null,
    productType: typeof body.productType === "string" && body.productType.trim() ? body.productType.trim() : null,
    businessCategory: typeof body.businessCategory === "string" ? body.businessCategory : "CREATOR_TEMPLATE",
    creatorUserId: typeof body.creatorUserId === "string" && body.creatorUserId.trim() ? body.creatorUserId.trim() : null,
    promotional: Boolean(body.promotional),
    minPriceMinor: body.minPriceMinor != null ? Number(body.minPriceMinor) : null,
    maxPriceMinor: body.maxPriceMinor != null ? Number(body.maxPriceMinor) : null,
  });
  if (saved.isActive) {
    const { syncCategoryPolicyToLegacyStores } = await import("@/lib/sellers/sync-legacy-policy");
    await syncCategoryPolicyToLegacyStores(saved);
  }
  return NextResponse.json({ success: true, data: saved });
}
