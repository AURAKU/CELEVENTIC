import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { validatePrivateMediaUpload } from "@/lib/ecosystem/private-media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function privateMediaRoot() {
  return path.resolve(
    process.env.PRIVATE_MEDIA_ROOT?.trim() || path.join(process.cwd(), "storage", "private-media")
  );
}

/**
 * CeleMe secure attachment upload — validated signatures only.
 * Production assets stay PENDING_SCAN until a scanner marks CLEAN.
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isEcosystemFeatureEnabled("privateMediaVault")) {
    return NextResponse.json({ error: "Private media is not enabled" }, { status: 403 });
  }

  const form = await req.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
  }

  const file = form.get("file");
  const threadId = String(form.get("threadId") ?? "").trim() || "pending";
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file is required" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const validation = validatePrivateMediaUpload({
    declaredMime: file.type || "application/octet-stream",
    bytes: buffer,
  });
  if (!validation.ok) {
    return NextResponse.json({ error: validation.reason }, { status: 400 });
  }

  const assetId = randomUUID().replace(/-/g, "").slice(0, 24);
  const extByMime: Record<string, string> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
    "audio/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/mpeg": ".mp3",
    "audio/mp4": ".m4a",
    "video/webm": ".webm",
    "video/mp4": ".mp4",
  };
  const ext = extByMime[validation.canonicalMime] ?? ".bin";
  const storageKey = path.join("celeme", session.user.id, `${assetId}${ext}`);
  const abs = path.join(privateMediaRoot(), storageKey);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, buffer);

  const asset = await prisma.privateMediaAsset.create({
    data: {
      id: assetId,
      ownerUserId: session.user.id,
      domain: "messaging",
      resourceType: "celeme_message",
      resourceId: threadId,
      storageKey,
      mimeType: validation.canonicalMime,
      sizeBytes: buffer.byteLength,
      sha256: validation.sha256,
      scanStatus: process.env.NODE_ENV === "production" ? "PENDING_SCAN" : "CLEAN",
    },
  });

  return NextResponse.json({
    success: true,
    data: {
      id: asset.id,
      mimeType: asset.mimeType,
      sizeBytes: asset.sizeBytes,
      scanStatus: asset.scanStatus,
    },
  });
}
