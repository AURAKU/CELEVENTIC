import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { creatorServices } from "@/services/creators";
import { CreatorPublishError } from "@/services/creators/creator-publish.service";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  try {
    await creatorServices.publish.requireCreator(session.user.id);
    const template = await creatorServices.publish.submit(id, session.user.id, Boolean(body.rightsConfirmed));
    return NextResponse.json({ success: true, data: template });
  } catch (error) {
    if (error instanceof CreatorPublishError) {
      const status = error.code === "forbidden" ? 403 : error.code === "not_found" ? 404 : 400;
      return NextResponse.json({ error: error.message, code: error.code, issues: error.issues }, { status });
    }
    return NextResponse.json({ error: "Could not submit template." }, { status: 500 });
  }
}
