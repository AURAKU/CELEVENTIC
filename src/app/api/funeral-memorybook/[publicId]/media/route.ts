import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { storeUploadFile } from "@/lib/uploads/file-storage";
import { memoryBookService } from "@/server/memorybook";
import { memoryBookErrorResponse } from "../../respond";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 8 * 1024 * 1024;

export async function POST(req: Request, context: { params: Promise<{ publicId: string }> }) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  try {
    const { publicId } = await context.params;
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose an image file", code: "FILE_REQUIRED" }, { status: 400 });
    }
    if (!IMAGE_TYPES.has(file.type)) {
      return NextResponse.json({ error: "Use a JPEG, PNG, or WebP image", code: "FILE_TYPE" }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "Image must be 8 MB or smaller", code: "FILE_SIZE" }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 80) || "photo";
    const stored = await storeUploadFile("memorybook", publicId, `${Date.now()}-${safeName}`, buffer);
    const caption = typeof form.get("caption") === "string" ? String(form.get("caption")) : "";
    const data = await memoryBookService.saveDocument(
      publicId,
      { userId: session.user.id, role: session.user.role },
      {
        type: "registerMedia",
        kind: "IMAGE",
        storageKey: stored.relativePath,
        posterKey: null,
        caption,
        transcript: null,
        attribution: "",
        byteSize: buffer.length,
      }
    );
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return memoryBookErrorResponse(error);
  }
}
