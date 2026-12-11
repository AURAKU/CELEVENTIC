import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createUnpaidCommerceOrder, listUnpaidCommerceOrders } from "@/services/commerce/unpaid-order.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const orders = await listUnpaidCommerceOrders(session.user.id);
  return NextResponse.json({
    success: true,
    paymentTaken: false,
    stockReserved: false,
    orders,
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let json: { productId?: unknown; variantId?: unknown; quantity?: unknown };
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const result = await createUnpaidCommerceOrder({
    buyerUserId: session.user.id,
    productId: typeof json.productId === "string" ? json.productId : "",
    variantId: typeof json.variantId === "string" ? json.variantId : undefined,
    quantity: typeof json.quantity === "number" ? json.quantity : 1,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error, paymentTaken: false }, { status: 400 });
  }
  return NextResponse.json({ success: true, order: result.order }, { status: 201 });
}
