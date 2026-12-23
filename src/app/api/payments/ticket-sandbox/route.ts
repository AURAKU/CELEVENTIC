import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";
import { requestClientIp } from "@/lib/http/client-ip";
import { TICKET_SANDBOX_COOKIE, sandboxSessionValue } from "@/lib/payments/ticket-sandbox";
import {
  initializeSandboxTicketPayment,
  SandboxCheckoutError,
} from "@/services/payments/ticket-sandbox.service";

export const dynamic = "force-dynamic";

const initSchema = z.object({
  ticketOrderId: z.string().min(1),
  retrievalKey: z.string().min(8).max(200),
});

function cookieSecure(req: Request): boolean {
  const forwarded = req.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https";
  return new URL(req.url).protocol === "https:";
}

export async function POST(req: Request) {
  const limited = await rateLimit(`ticket-sandbox-init:${requestClientIp(req)}`, 12, 60);
  if (!limited.success) {
    return NextResponse.json({ error: "Too many checkout attempts. Please wait a moment." }, { status: 429 });
  }

  try {
    const data = initSchema.parse(await req.json());
    const started = await initializeSandboxTicketPayment(data);
    const response = NextResponse.json({
      success: true,
      data: {
        reference: started.reference,
        checkoutPath: started.checkoutPath,
        environment: "sandbox",
        providerContacted: false,
        alreadySettled: started.alreadySettled,
      },
    });
    if (started.settlementToken) {
      response.cookies.set({
        name: TICKET_SANDBOX_COOKIE,
        value: sandboxSessionValue(started.reference, started.settlementToken),
        httpOnly: true,
        sameSite: "lax",
        path: "/api/payments/ticket-sandbox",
        maxAge: 20 * 60,
        secure: cookieSecure(req),
      });
    }
    return response;
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Checkout details are incomplete." }, { status: 400 });
    }
    if (error instanceof SandboxCheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[ticket-sandbox.init]", error instanceof Error ? error.message : "failed");
    return NextResponse.json({ error: "Sandbox checkout failed" }, { status: 500 });
  }
}
