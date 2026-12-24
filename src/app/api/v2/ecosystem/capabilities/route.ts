import { NextResponse } from "next/server";
import { publicEcosystemCapabilities } from "@/lib/ecosystem/capability-matrix";

export const dynamic = "force-dynamic";

/** Public, non-secret capability contract for web and future native clients. */
export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      capabilities: publicEcosystemCapabilities(),
    },
  });
}
