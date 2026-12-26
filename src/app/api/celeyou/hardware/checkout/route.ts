import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { ensureHardwareCartToken, readHardwareCartToken } from "@/lib/celeyou-hardware/cart-cookie";
import { startHardwareCheckout } from "@/services/celeyou-hardware/checkout.service";
import { PaymentProviderError } from "@/services/payments/payment.service";
import { customerFacingPaymentMessage } from "@/lib/errors/customer-facing";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().email(),
  phone: z.string().max(40).nullable().optional(),
  kind: z.enum(["guest", "registered", "gift", "corporate"]).default("guest"),
  method: z.string().optional(),
  clientTotalMinor: z.number().int().nonnegative().optional(),
  payWithWallet: z.boolean().optional(),
  walletPin: z.string().max(12).nullable().optional(),
  address: z.object({
    recipientName: z.string().min(2).max(80),
    recipientPhone: z.string().min(6).max(40),
    recipientEmail: z.string().email(),
    ghanaPostGps: z.string().max(40).nullable(),
    region: z.string().min(2).max(80),
    city: z.string().min(2).max(80),
    town: z.string().max(80).nullable(),
    landmark: z.string().max(160).nullable(),
    mapPin: z.object({ lat: z.number(), lng: z.number() }).nullable(),
    instructions: z.string().max(300).nullable(),
  }),
});

export async function POST(req: Request) {
  const session = await getSession();
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Checkout details are incomplete." }, { status: 400 });
  }
  const guestToken = session?.user?.id ? await readHardwareCartToken() : await ensureHardwareCartToken();
  try {
    const data = await startHardwareCheckout({
      userId: session?.user?.id ?? null,
      guestToken: session?.user?.id ? null : guestToken,
      email: parsed.data.email,
      phone: parsed.data.phone,
      kind: session?.user?.id ? parsed.data.kind === "guest" ? "registered" : parsed.data.kind : "guest",
      address: parsed.data.address,
      method: parsed.data.method,
      clientTotalMinor: parsed.data.clientTotalMinor,
      payWithWallet: parsed.data.payWithWallet,
      walletPin: parsed.data.walletPin,
    });
    if ("paymentError" in data && data.paymentError) {
      return NextResponse.json({
        success: true,
        data,
        paymentStarted: false,
        error: data.paymentError,
      });
    }
    return NextResponse.json({
      success: true,
      data,
      paymentStarted: Boolean(data.authorizationUrl || ("paid" in data && data.paid)),
    });
  } catch (error) {
    if (error instanceof PaymentProviderError) {
      return NextResponse.json({ error: customerFacingPaymentMessage(error) }, { status: 503 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Checkout could not start." },
      { status: 400 }
    );
  }
}
