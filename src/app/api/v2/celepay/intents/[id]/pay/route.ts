import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import { createPrismaCelePayIntentRepository } from "@/services/celepay/intent.repository";
import { intentActorId } from "@/services/celepay/intent.service";
import { settleCelePayIntent } from "@/services/celepay/settle-intent.service";

export const dynamic = "force-dynamic";

const schema = z.object({
  pin: z.string().regex(/^\d{4,6}$/),
});

/** Recipient pays a sandbox payment request or invoice through CeleWallet. Live money stays off. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  const payerUserId = intentActorId(session?.user?.id);
  if (!payerUserId) {
    return NextResponse.json({ error: "Unauthorized", liveMoney: false }, { status: 401 });
  }

  const limited = await rateLimitHighRisk(`celepay:intent-pay:${payerUserId}`, 10, 300);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many payment attempts.", liveMoney: false }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter your payment PIN.", liveMoney: false }, { status: 400 });
  }

  const { id } = await ctx.params;
  const result = await settleCelePayIntent({
    payerUserId,
    intentId: id,
    pin: parsed.data.pin,
    repo: createPrismaCelePayIntentRepository(),
  });
  if (!result.ok) {
    return NextResponse.json(
      { success: false, error: result.error, liveMoney: false, environment: "SANDBOX" },
      { status: result.status }
    );
  }
  return NextResponse.json({ success: true, data: result });
}
