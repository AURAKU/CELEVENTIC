import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import { celeWalletErrorResponse } from "@/lib/celewallet/http-errors";
import {
  CUSTOMER_CHECK_DETAILS,
  CUSTOMER_SIGN_IN_AGAIN,
  CUSTOMER_TRY_LATER,
  CUSTOMER_WAIT_A_MOMENT,
} from "@/lib/celewallet/customer-messages";
import { toBigIntMinor } from "@/lib/celewallet/pg-pool";
import {
  authorizeTransactionWithPin,
  changePaymentPin,
  getPaymentPinStatus,
  setOrCreatePaymentPin,
} from "@/services/celewallet/payment-auth.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: CUSTOMER_SIGN_IN_AGAIN }, { status: 401 });
  }
  try {
    const status = await getPaymentPinStatus(session.user.id);
    return NextResponse.json({ success: true, data: status });
  } catch (error) {
    return celeWalletErrorResponse(error);
  }
}

const pinActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    pin: z.string().regex(/^\d{4,6}$/),
  }),
  z.object({
    action: z.literal("change"),
    currentPin: z.string().regex(/^\d{4,6}$/),
    newPin: z.string().regex(/^\d{4,6}$/),
  }),
  z.object({
    action: z.literal("authorize_transfer"),
    pin: z.string().regex(/^\d{4,6}$/),
    recipientUserId: z.string().min(1),
    amountMinor: z.number().int().positive(),
    currency: z.string().length(3).default("GHS"),
  }),
]);

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: CUSTOMER_SIGN_IN_AGAIN }, { status: 401 });
  }

  const rl = await rateLimitHighRisk(`celewallet:pin:${session.user.id}`, 12, 300);
  if (!rl.success) {
    return NextResponse.json(
      { error: rl.failClosed ? CUSTOMER_TRY_LATER : CUSTOMER_WAIT_A_MOMENT },
      { status: rl.failClosed ? 503 : 429 }
    );
  }

  const parsed = pinActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: CUSTOMER_CHECK_DETAILS },
      { status: 400 }
    );
  }

  try {
    switch (parsed.data.action) {
      case "create": {
        await setOrCreatePaymentPin(session.user.id, parsed.data.pin);
        return NextResponse.json({ success: true, data: { hasPin: true } }, { status: 201 });
      }
      case "change": {
        await changePaymentPin(session.user.id, parsed.data.currentPin, parsed.data.newPin);
        return NextResponse.json({ success: true, data: { changed: true } });
      }
      case "authorize_transfer": {
        const auth = await authorizeTransactionWithPin({
          userId: session.user.id,
          pin: parsed.data.pin,
          purpose: "INTERNAL_TRANSFER",
          recipientUserId: parsed.data.recipientUserId,
          amountMinor: toBigIntMinor(parsed.data.amountMinor),
          currency: parsed.data.currency,
          deviceFingerprint: req.headers.get("user-agent")?.slice(0, 120) ?? null,
        });
        return NextResponse.json({ success: true, data: auth });
      }
    }
  } catch (error) {
    return celeWalletErrorResponse(error);
  }
}
