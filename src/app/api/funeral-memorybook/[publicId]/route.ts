import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { memoryBookService } from "@/server/memorybook";
import { memoryBookErrorResponse } from "../respond";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request, context: { params: Promise<{ publicId: string }> }) {
  const session = await getSession();
  try {
    const { publicId } = await context.params;
    const view = new URL(req.url).searchParams.get("view");
    const data = await memoryBookService.getForViewer(
      publicId,
      {
        userId: session?.user?.id,
        role: session?.user?.role,
      },
      { view: view === "published" || view === "draft" ? view : undefined, purpose: "json" }
    );
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return memoryBookErrorResponse(error);
  }
}
