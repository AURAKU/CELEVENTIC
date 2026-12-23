import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { memoryBookService, type MemoryBookAccessPurpose } from "@/server/memorybook";
import { memoryBookErrorResponse } from "../../respond";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function purposeOf(value: unknown): MemoryBookAccessPurpose {
  return value === "media" || value === "download" || value === "json" ? value : "json";
}

export async function POST(req: Request, context: { params: Promise<{ publicId: string }> }) {
  const session = await getSession();
  try {
    const { publicId } = await context.params;
    const body = (await req.json().catch(() => ({}))) as { password?: unknown; purpose?: unknown };
    const decision = await memoryBookService.checkAccess(
      publicId,
      {
        userId: session?.user?.id,
        role: session?.user?.role,
        password: typeof body.password === "string" ? body.password : null,
      },
      purposeOf(body.purpose)
    );
    return NextResponse.json({ success: true, data: decision });
  } catch (error) {
    return memoryBookErrorResponse(error);
  }
}
