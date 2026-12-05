import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { celePocketMemoryService } from "@/services/celepocket/memory.service";

export const dynamic = "force-dynamic";

function gate() {
  if (!isEcosystemFeatureEnabled("celeaiPreview")) {
    return NextResponse.json(
      { error: "CelePocket preview is not enabled for this environment" },
      { status: 403 }
    );
  }
  return null;
}

const createSchema = z.object({
  kind: z.enum(["EXPLICIT", "LEARNED", "PREFERENCE"]),
  content: z.string().min(1).max(4000),
  title: z.string().max(120).optional(),
  source: z.enum(["USER_ENTRY", "ASSISTANT_INFERRED", "IMPORT", "SYSTEM"]).optional(),
  sensitivity: z.enum(["NORMAL", "SENSITIVE"]).optional(),
  confidence: z.number().min(0).max(100).optional(),
  allowModelTrain: z.boolean().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  provenance: z.record(z.unknown()).optional(),
});

export async function GET(req: Request) {
  const blocked = gate();
  if (blocked) return blocked;
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const q = url.searchParams.get("q");
  if (q) {
    const data = await celePocketMemoryService.search(session.user.id, q);
    return NextResponse.json({ success: true, data });
  }
  const page = Number(url.searchParams.get("page") || "1");
  const pageSize = Number(url.searchParams.get("pageSize") || "20");
  await celePocketMemoryService.applyRetention(session.user.id);
  const data = await celePocketMemoryService.list(session.user.id, page, pageSize);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const blocked = gate();
  if (blocked) return blocked;
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = createSchema.parse(await req.json());
    const row = await celePocketMemoryService.create(session.user.id, {
      kind: body.kind,
      content: body.content,
      title: body.title,
      source: body.source,
      sensitivity: body.sensitivity,
      confidence: body.confidence,
      allowModelTrain: body.allowModelTrain === true,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      provenance: body.provenance,
    });
    return NextResponse.json({
      success: true,
      data: { id: row.id, kind: row.kind, createdAt: row.createdAt.toISOString() },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Create failed" },
      { status: 400 }
    );
  }
}
