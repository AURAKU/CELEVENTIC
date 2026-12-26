import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { approveArtwork, saveArtwork, trackOrder } from "@/services/celeyou-hardware/commerce.service";
import { withHardwareStore } from "@/services/celeyou-hardware/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ reference: string }> }) {
  const session = await getSession();
  const { reference } = await ctx.params;
  const url = new URL(req.url);
  const body = (await req.json().catch(() => null)) as {
    action?: string;
    itemId?: string;
    qrDestination?: string | null;
    nfcDestination?: string | null;
    frontPreview?: string;
    backPreview?: string;
    trackingSecret?: string | null;
    email?: string | null;
  } | null;
  const visible = await trackOrder({
    reference,
    userId: session?.user?.id ?? null,
    trackingSecret: body?.trackingSecret ?? url.searchParams.get("t"),
    email: body?.email ?? url.searchParams.get("email"),
  });
  if (!visible) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  const order = await withHardwareStore((store) => store.read().orders.find((row) => row.reference === reference) ?? null);
  if (!order || !body?.itemId) return NextResponse.json({ error: "Invalid artwork request." }, { status: 400 });
  const actorUserId = session?.user?.id ?? `guest:${order.reference}`;
  if (order.customerUserId && order.customerUserId !== session?.user?.id) {
    return NextResponse.json({ error: "Only the order owner can approve artwork." }, { status: 403 });
  }
  try {
    if (body.action === "approve") {
      const data = await approveArtwork({ orderId: order.id, itemId: body.itemId, actorUserId });
      return NextResponse.json({ success: true, data });
    }
    const data = await saveArtwork({
      orderId: order.id,
      itemId: body.itemId,
      actorUserId,
      qrDestination: body.qrDestination ?? null,
      nfcDestination: body.nfcDestination ?? null,
      frontPreview: body.frontPreview ?? "front",
      backPreview: body.backPreview ?? "back",
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Artwork could not be saved." },
      { status: 400 }
    );
  }
}
