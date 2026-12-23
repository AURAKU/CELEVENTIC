import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { TICKET_DELIVERY_CHANNELS } from "@/lib/tickets/delivery";
import { sendOrderTicketDelivery } from "@/services/tickets/ticket-delivery.service";

const bodySchema = z.object({
  channel: z.enum(TICKET_DELIVERY_CHANNELS),
  key: z.string().optional(),
  destination: z.string().max(200).optional(),
  recover: z.boolean().optional(),
});

function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

export async function POST(req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const ip = clientIp(req);
  const limited = await rateLimit(`ticket-delivery:${ip}`, 10, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { orderId } = await params;
  const session = await getServerSession(authOptions);
  const body = bodySchema.parse(await req.json());
  try {
    const result = await sendOrderTicketDelivery({
      orderId,
      channel: body.channel,
      retrievalKey: body.key,
      destination: body.destination,
      recover: body.recover,
      userId: session?.user?.id,
    });
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid delivery request" }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Delivery failed";
    const status = message === "Order not found" ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
