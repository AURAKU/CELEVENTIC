import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { memoryBookService } from "@/server/memorybook";
import { memoryBookErrorResponse } from "../../respond";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request, context: { params: Promise<{ publicId: string }> }) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  try {
    const { publicId } = await context.params;
    const operation = await req.json();
    const data = await memoryBookService.saveDocument(
      publicId,
      { userId: session.user.id, role: session.user.role },
      operation
    );
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return memoryBookErrorResponse(error);
  }
}
