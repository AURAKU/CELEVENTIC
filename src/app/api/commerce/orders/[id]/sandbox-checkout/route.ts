import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { settleUnpaidOrderInSandbox } from "@/services/commerce/sandbox-checkout.service";

export const dynamic = "force-dynamic";

/** Settles one saved order on the development ledger. Production and anonymous callers are refused. */
export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const result = await settleUnpaidOrderInSandbox({
    buyerUserId: session.user.id,
    unpaidOrderId: id,
  });
  if (!result.ok) {
    const status = result.error.includes("production") ? 403 : 400;
    return NextResponse.json({ error: result.error }, { status });
  }
  return NextResponse.json({
    success: true,
    alreadySettled: result.alreadySettled,
    checkout: {
      id: result.checkout.id,
      status: result.checkout.status,
      liveProviderCalled: false,
      movesGhs: false,
    },
  });
}
