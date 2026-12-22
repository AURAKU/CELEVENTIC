import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { celeWalletErrorResponse } from "@/lib/celewallet/http-errors";
import { CUSTOMER_SIGN_IN_AGAIN } from "@/lib/celewallet/customer-messages";
import { getAuthoritativeTransactionReceipt } from "@/services/celewallet/transfer.service";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: CUSTOMER_SIGN_IN_AGAIN }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const receipt = await getAuthoritativeTransactionReceipt({
      environment: "SANDBOX",
      transactionId: id,
      callerUserId: session.user.id,
    });
    return NextResponse.json({ success: true, data: receipt });
  } catch (error) {
    return celeWalletErrorResponse(error);
  }
}
