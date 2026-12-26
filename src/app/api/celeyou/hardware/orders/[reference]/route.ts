import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { trackOrder } from "@/services/celeyou-hardware/commerce.service";
import { confirmHardwareCheckoutReference } from "@/services/celeyou-hardware/checkout.service";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ reference: string }> }) {
  const { reference } = await ctx.params;
  const url = new URL(req.url);
  const session = await getSession();
  const paymentRef = url.searchParams.get("paymentReference");
  if (paymentRef) {
    await confirmHardwareCheckoutReference(paymentRef).catch(() => undefined);
  }
  const data = await trackOrder({
    reference,
    userId: session?.user?.id ?? null,
    trackingSecret: url.searchParams.get("t"),
    email: url.searchParams.get("email"),
  });
  if (!data) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  return NextResponse.json({ success: true, data });
}
