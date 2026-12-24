import { NextResponse } from "next/server";
import { NATIVE_READINESS } from "@/lib/ecosystem/capability-matrix";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      ...NATIVE_READINESS,
      note: "The web app does not claim browser support for background Bluetooth, certified Find networks, or hardware palm capture.",
    },
  });
}
