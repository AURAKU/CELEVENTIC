import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { paymentService } from "@/services/payments/payment.service";
import { customerFacingPaymentMessage } from "@/lib/errors/customer-facing";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { decimalToMinorUnits, toMajorUnits } from "@/lib/gifts/money";

const schema = z.object({
  provider: z.enum(["PAYSTACK", "FLUTTERWAVE", "HUBTEL", "STRIPE"]).optional().nullable(),
  method: z.enum(["card", "mobile_money", "bank_transfer", "alipay", "wechat_pay"]).optional(),
  email: z.string().email(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await params;
    const body = schema.parse(await req.json());

    const booking = await prisma.vendorBooking.findFirst({
      where: { id, organizerId: session.user.id, deletedAt: null },
    });
    if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    if (!["AWAITING_PAYMENT", "DEPOSIT_PAID"].includes(booking.status)) {
      return NextResponse.json({ error: "Booking is not awaiting payment" }, { status: 400 });
    }

    const source =
      booking.status === "AWAITING_PAYMENT"
        ? (booking.depositAmount ?? booking.agreedAmount)
        : booking.remainingAmount;
    const amountMinor = source == null ? 0 : decimalToMinorUnits(source, booking.currency);

    if (amountMinor <= 0) return NextResponse.json({ error: "Nothing to pay" }, { status: 400 });

    const result = await paymentService.initializePayment(
      session.user.id,
      body.provider ?? null,
      "VENDOR_BOOKING",
      {
        email: body.email,
        amount: toMajorUnits(amountMinor, booking.currency),
        amountMinor,
        currency: booking.currency,
        purpose: "VENDOR_BOOKING",
        method: body.method,
        metadata: { bookingId: booking.id, vendorId: booking.vendorId },
      },
      {
        vendorBookingId: booking.id,
        idempotencyKey: `vendor-booking-${booking.id}-${booking.status}`,
      }
    );

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    return NextResponse.json(
      { error: customerFacingPaymentMessage(error) },
      { status: 503 }
    );
  }
}
