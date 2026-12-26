import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { openAfterSales } from "@/services/celeyou-hardware/commerce.service";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await getSession();
  const body = (await req.json().catch(() => null)) as {
    reference?: string;
    kind?: "CANCEL" | "RETURN" | "EXCHANGE" | "WARRANTY" | "DEFECT" | "REFUND";
    reason?: string;
    trackingSecret?: string;
    email?: string;
  } | null;
  if (!body?.reference || !body.kind || !body.reason) {
    return NextResponse.json({ error: "Reference, kind, and reason are required." }, { status: 400 });
  }
  try {
    const data = await openAfterSales({
      userId: session?.user?.id ?? null,
      reference: body.reference,
      kind: body.kind,
      reason: body.reason,
      trackingSecret: body.trackingSecret ?? null,
      email: body.email ?? null,
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not open the case." },
      { status: 400 }
    );
  }
}
