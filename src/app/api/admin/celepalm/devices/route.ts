import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { adminListCelePalmDevices } from "@/services/celepalm/lifecycle.service";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const url = new URL(req.url);
  const page = Number(url.searchParams.get("page") || "1") || 1;
  const data = await adminListCelePalmDevices(page, 20);
  return NextResponse.json({
    success: true,
    data: {
      ...data,
      templatesStored: false,
      biometricCredentials: false,
    },
  });
}
