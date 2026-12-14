import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { resolveCeleventicScan } from "@/lib/scan/resolve-scan";
import type { UserRole } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ outcome: "denied", message: "Sign in to scan.", href: null }, { status: 401 });
  }

  const limit = await rateLimit(`scan-resolve:${session.user.id}`, 40, 60);
  if (!limit.success) {
    return NextResponse.json(
      { outcome: "refused", message: "Too many scans. Wait a moment and try again.", href: null },
      { status: 429 }
    );
  }

  let payload = "";
  try {
    const body = (await req.json()) as { payload?: unknown };
    payload = typeof body.payload === "string" ? body.payload : "";
  } catch {
    payload = "";
  }

  try {
    const result = await resolveCeleventicScan(payload, {
      id: session.user.id,
      role: session.user.role as UserRole,
    });
    return NextResponse.json({
      outcome: result.outcome,
      kind: result.kind,
      label: result.label,
      message: result.message,
      href: result.href,
    });
  } catch {
    return NextResponse.json({
      outcome: "refused",
      kind: "unknown",
      label: "Unknown code",
      message: "This code could not be checked. Nothing was opened.",
      href: null,
    });
  }
}
