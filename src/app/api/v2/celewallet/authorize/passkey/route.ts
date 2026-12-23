import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import { toBigIntMinor } from "@/lib/celewallet/pg-pool";
import { celeWalletErrorResponse } from "@/lib/celewallet/http-errors";
import { webAuthnOriginFromRequest } from "@/lib/webauthn/request-origin";
import { hashTransactionAuthorizationDetails } from "@/lib/authorization/details-hash";
import { beginPasskeyAuthentication } from "@/services/auth/webauthn.service";
import { authorizePaymentWithPasskey } from "@/lib/authorization/engine";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limited = await rateLimitHighRisk(`celewallet:passkey:${session.user.id}`, 12, 300);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many attempts" }, { status: limited.failClosed ? 503 : 429 });
  }
  const body = (await req.json().catch(() => null)) as {
    action?: "options" | "verify";
    recipientUserId?: string;
    amountMinor?: number;
    currency?: string;
    feeMinor?: number;
    response?: AuthenticationResponseJSON;
    expectedChallenge?: string;
  } | null;
  if (!body?.recipientUserId || !body.amountMinor || !body.currency) {
    return NextResponse.json({ error: "Transaction details required" }, { status: 400 });
  }
  const purpose = "INTERNAL_TRANSFER" as const;
  const detailsHash = hashTransactionAuthorizationDetails({
    payerUserId: session.user.id,
    recipientUserId: body.recipientUserId,
    amountMinor: String(body.amountMinor),
    currency: body.currency,
    feeMinor: String(body.feeMinor ?? 0),
    paymentSource: "WALLET",
    action: purpose,
    purpose,
  });
  try {
    if (body.action === "options") {
      const options = await beginPasskeyAuthentication({
        origin: webAuthnOriginFromRequest(req),
        userId: session.user.id,
        purpose: "payment",
        bindingHash: detailsHash,
      });
      return NextResponse.json({
        success: true,
        data: {
          options,
          display: {
            recipientUserId: body.recipientUserId,
            amountMinor: body.amountMinor,
            currency: body.currency,
            feeMinor: body.feeMinor ?? 0,
            paymentSource: "WALLET",
            action: purpose,
          },
        },
      });
    }
    if (!body.response || !body.expectedChallenge) {
      return NextResponse.json({ error: "Passkey assertion required" }, { status: 400 });
    }
    const auth = await authorizePaymentWithPasskey({
      userId: session.user.id,
      origin: webAuthnOriginFromRequest(req),
      recipientUserId: body.recipientUserId,
      amountMinor: toBigIntMinor(body.amountMinor),
      currency: body.currency,
      feeMinor: toBigIntMinor(body.feeMinor ?? 0),
      response: body.response,
      expectedChallenge: body.expectedChallenge,
    });
    return NextResponse.json({ success: true, data: auth });
  } catch (error) {
    return celeWalletErrorResponse(error);
  }
}
