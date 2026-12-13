import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { memoryBookService, toPublicReaderBook } from "@/server/memorybook";
import { memoryBookErrorResponse } from "../../respond";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request, context: { params: Promise<{ publicId: string }> }) {
  const session = await getSession();
  const password = req.headers.get("x-memorybook-password");
  try {
    const { publicId } = await context.params;
    const view = await memoryBookService.getForViewer(
      publicId,
      {
        userId: session?.user?.id,
        role: session?.user?.role,
        password,
      },
      { view: "published", purpose: "json" }
    );
    return NextResponse.json(toPublicReaderBook(view));
  } catch (error) {
    return memoryBookErrorResponse(error);
  }
}
