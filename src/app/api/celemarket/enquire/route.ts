import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { messageService } from "@/services/messages/message.service";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  vendorId: z.string().max(80).optional(),
  merchantId: z.string().max(80).optional(),
  productId: z.string().max(80).optional(),
  bookingId: z.string().max(80).optional(),
  body: z.string().min(1).max(4000),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limited = await rateLimit(`celemarket:enquire:${session.user.id}`, 20, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many enquiries. Wait a moment and try again." }, { status: 429 });
  }
  try {
    const body = schema.parse(await req.json());
    let recipientId: string | null = null;
    if (body.vendorId) {
      const vendor = await prisma.vendor.findUnique({
        where: { id: body.vendorId },
        select: { userId: true },
      });
      recipientId = vendor?.userId ?? null;
    } else if (body.merchantId) {
      const merchant = await prisma.commerceMerchant.findUnique({
        where: { id: body.merchantId },
        select: { userId: true },
      });
      recipientId = merchant?.userId ?? null;
    } else if (body.productId) {
      const product = await prisma.commerceProduct.findUnique({
        where: { id: body.productId },
        select: { merchant: { select: { userId: true } } },
      });
      recipientId = product?.merchant.userId ?? null;
    }
    if (!recipientId) {
      return NextResponse.json({ error: "Seller could not be resolved" }, { status: 404 });
    }
    if (recipientId === session.user.id) {
      return NextResponse.json({ error: "You cannot message your own listing" }, { status: 400 });
    }
    const context = [
      body.productId ? `product:${body.productId}` : null,
      body.bookingId ? `booking:${body.bookingId}` : null,
    ]
      .filter(Boolean)
      .join(" ");
    const message = await messageService.send({
      senderId: session.user.id,
      recipientId,
      subject: "CeleMarket enquiry",
      body: context ? `${body.body}\n\n${context}` : body.body,
    });
    return NextResponse.json({
      success: true,
      data: { threadHint: "/dashboard/messages", messageId: message.id },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Enquiry failed" },
      { status: 400 }
    );
  }
}
