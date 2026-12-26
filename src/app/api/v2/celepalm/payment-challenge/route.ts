import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import {
  attemptCelePayPalmAuthorization,
  createCelePayPalmPaymentChallenge,
} from "@/services/celepalm/payment-authorization.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  action: z.literal("create"),
  merchantRef: z.string().min(1).max(120),
  terminalId: z.string().min(1).max(120),
  transactionRef: z.string().min(1).max(120),
  amountMinor: z.number().int().min(0),
  currency: z.string().min(3).max(8).default("GHS"),
});

const confirmSchema = z.object({
  action: z.literal("confirm"),
  challengeId: z.string().min(1).max(120),
  merchantRef: z.string().min(1).max(120),
  terminalId: z.string().min(1).max(120),
  transactionRef: z.string().min(1).max(120),
  amountMinor: z.number().int().min(0),
  currency: z.string().min(3).max(8).default("GHS"),
  explicitIntentConfirmed: z.boolean(),
});

const bodySchema = z.discriminatedUnion("action", [createSchema, confirmSchema]);

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid payment challenge payload." }, { status: 400 });

  if (parsed.data.action === "create") {
    const data = await createCelePayPalmPaymentChallenge({
      userId: session.user.id,
      merchantRef: parsed.data.merchantRef,
      terminalId: parsed.data.terminalId,
      transactionRef: parsed.data.transactionRef,
      amountMinor: parsed.data.amountMinor,
      currency: parsed.data.currency,
    });
    return NextResponse.json({ success: true, data });
  }

  const data = await attemptCelePayPalmAuthorization({
    userId: session.user.id,
    challengeId: parsed.data.challengeId,
    merchantRef: parsed.data.merchantRef,
    terminalId: parsed.data.terminalId,
    transactionRef: parsed.data.transactionRef,
    amountMinor: parsed.data.amountMinor,
    currency: parsed.data.currency,
    explicitIntentConfirmed: parsed.data.explicitIntentConfirmed,
  });
  return NextResponse.json({ success: true, data });
}