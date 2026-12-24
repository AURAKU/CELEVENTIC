import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { creatorServices } from "@/services/creators";
import { CreatorPublishError } from "@/services/creators/creator-publish.service";
import { parsePaginationFromUrl, ADMIN_TABLE_LIMIT } from "@/lib/pagination";

export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { page, limit } = parsePaginationFromUrl(req.url, { limit: ADMIN_TABLE_LIMIT });
  const data = await creatorServices.store.listTemplates({ page, limit });
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  try {
    const template = await creatorServices.publish.adminReview(
      String(body.templateId),
      session.user.id,
      body.action,
      typeof body.notes === "string" ? body.notes : undefined
    );
    return NextResponse.json({ success: true, data: template });
  } catch (error) {
    if (error instanceof CreatorPublishError) {
      return NextResponse.json({ error: error.message, code: error.code, issues: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Review failed." }, { status: 500 });
  }
}
