import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";
import { requestClientIp } from "@/lib/http/client-ip";
import { readSandboxSessionCookie } from "@/lib/payments/ticket-sandbox";
import { SandboxCheckoutError, settleSandboxTicketPayment } from "@/services/payments/ticket-sandbox.service";

export const dynamic = "force-dynamic";

const settleSchema = z.object({
  reference: z.string().min(8).max(80),
  outcome: z.enum(["paid", "failed", "cancelled"]),
});

/**
 * Settles a sandbox ticket payment from the httpOnly checkout cookie.
 * A success flag in the body, or a browser return address, does not issue tickets.
 */
export async function POST(req: Request) {
  const limited = await rateLimit(`ticket-sandbox-settle:${requestClientIp(req)}`, 20, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many checkout attempts. Please wait a moment." }, { status: 429 });
  }

  try {
    const data = settleSchema.parse(await req.json());
    const session = readSandboxSessionCookie(req.headers.get("cookie"));
    if (!session || session.reference !== data.reference) {
      return NextResponse.json({ error: "This checkout session is not verified." }, { status: 401 });
    }
    const receipt = await settleSandboxTicketPayment({
      reference: data.reference,
      token: session.token,
      outcome: data.outcome,
    });
    return NextResponse.json({ success: true, data: receipt });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Checkout action is incomplete." }, { status: 400 });
    }
    if (error instanceof SandboxCheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[ticket-sandbox.settle]", error instanceof Error ? error.message : "failed");
    return NextResponse.json({ error: "Sandbox settlement failed" }, { status: 500 });
  }
}
