import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { fulfillSandboxCheckout } from "@/services/commerce/sandbox-checkout.service";

export const dynamic = "force-dynamic";

/** The merchant marks a sandbox sale fulfilled. No carrier is contacted. */
export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const result = await fulfillSandboxCheckout({
    merchantUserId: session.user.id,
    checkoutId: id,
  });
  if (!result.ok) {
    const status = result.error === "Checkout not found." ? 404 : 403;
    return NextResponse.json({ error: result.error }, { status });
  }
  return NextResponse.json({ success: true, alreadyFulfilled: result.alreadyFulfilled });
}
