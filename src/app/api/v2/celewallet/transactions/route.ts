import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { celeWalletErrorResponse } from "@/lib/celewallet/http-errors";
import { CUSTOMER_SIGN_IN_AGAIN } from "@/lib/celewallet/customer-messages";
import { toBigIntMinor } from "@/lib/celewallet/pg-pool";
import { listWalletTransactionsCursor } from "@/services/celewallet/transfer.service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: CUSTOMER_SIGN_IN_AGAIN }, { status: 401 });
  }

  const sp = new URL(req.url).searchParams;
  const minRaw = sp.get("minAmountMinor");
  const maxRaw = sp.get("maxAmountMinor");

  try {
    const data = await listWalletTransactionsCursor({
      environment: "SANDBOX",
      userId: session.user.id,
      cursor: sp.get("cursor"),
      limit: sp.get("limit") ? Number(sp.get("limit")) : 20,
      currency: sp.get("currency"),
      txType: sp.get("txType"),
      status: sp.get("status"),
      dateFrom: sp.get("dateFrom"),
      dateTo: sp.get("dateTo"),
      minAmountMinor: minRaw && /^\d+$/.test(minRaw) ? toBigIntMinor(minRaw) : null,
      maxAmountMinor: maxRaw && /^\d+$/.test(maxRaw) ? toBigIntMinor(maxRaw) : null,
      search: sp.get("search"),
    });

    return NextResponse.json({ success: true, data });
  } catch (error) {
    return celeWalletErrorResponse(error);
  }
}
