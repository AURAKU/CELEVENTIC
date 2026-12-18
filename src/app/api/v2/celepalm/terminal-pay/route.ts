import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import { getCelePalmProvider } from "@/lib/celepalm/provider";
import {
  attemptCelePalmTerminalPaymentAuthorization,
  CELEPALM_TERMINAL_PAYMENT_POLICY,
} from "@/lib/celepalm/terminal-payment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Dedicated terminal payment authorization remains disabled. */
export async function POST() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const matcher = getCelePalmMatcher();
  const liveness = await getCelePalmProvider().checkLiveness();
  const result = attemptCelePalmTerminalPaymentAuthorization({
    matcherConfigured: matcher.recognizes,
    livenessPassed: liveness.live,
  });
  return NextResponse.json({
    success: true,
    data: {
      ...result,
      policy: CELEPALM_TERMINAL_PAYMENT_POLICY,
      authorizesPayments: false,
    },
  });
}
