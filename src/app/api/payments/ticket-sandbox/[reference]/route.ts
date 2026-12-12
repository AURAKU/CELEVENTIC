import { NextResponse } from "next/server";
import { readSandboxSessionCookie } from "@/lib/payments/ticket-sandbox";
import { readSandboxTicketCheckout, SandboxCheckoutError } from "@/services/payments/ticket-sandbox.service";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const session = readSandboxSessionCookie(req.headers.get("cookie"));
  try {
    const receipt = await readSandboxTicketCheckout(reference, {
      includeSerials: session?.reference === reference,
    });
    return NextResponse.json({ success: true, data: receipt });
  } catch (error) {
    if (error instanceof SandboxCheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Checkout not found" }, { status: 404 });
  }
}
