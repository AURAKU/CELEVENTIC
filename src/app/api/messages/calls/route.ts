import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

/**
 * CM-4 audio/video calling — intentionally not implemented on this stack.
 * Calling requires separate media SFU infrastructure and physical-device acceptance.
 * This route exists so the client can show an honest unavailable state (no dead button).
 */
export async function POST() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json(
    {
      error: "CeleMe calling is not available in this environment",
      code: "CM4_INFRASTRUCTURE_REQUIRED",
      next: "Separate SFU provisioning + physical-device acceptance required before CM-4.",
    },
    { status: 501 }
  );
}

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({
    success: true,
    data: {
      available: false,
      reason: "CM4_INFRASTRUCTURE_REQUIRED",
    },
  });
}
