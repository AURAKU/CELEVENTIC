import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import {
  evaluateDomainAccess,
  type ServiceDomain,
} from "@/lib/ecosystem/identity-contracts";
import {
  isMediaScanDeliverable,
  privateMediaResponseHeaders,
  verifyPrivateMediaToken,
} from "@/lib/ecosystem/private-media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolvePrivateMediaPath(storageKey: string): string | null {
  if (!storageKey || storageKey.includes("\0") || storageKey.includes("..")) {
    return null;
  }
  const root = path.resolve(
    process.env.PRIVATE_MEDIA_ROOT?.trim() || path.join(process.cwd(), "storage", "private-media")
  );
  const resolved = path.resolve(root, storageKey);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    return null;
  }
  return resolved;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ attachmentId: string }> }
) {
  const { attachmentId } = await context.params;
  if (!attachmentId || attachmentId.length > 120) {
    return NextResponse.json({ error: "Invalid attachment identifier" }, { status: 400 });
  }

  const asset = await prisma.privateMediaAsset.findUnique({
    where: { id: attachmentId },
  });

  if (!asset || asset.deletedAt) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  if (asset.retentionUntil && asset.retentionUntil.getTime() <= Date.now()) {
    return NextResponse.json({ error: "Attachment retention expired" }, { status: 410 });
  }

  // Authorize via either short-lived HMAC signed token or authenticated session
  const token = req.nextUrl.searchParams.get("token");
  let actorUserId: string | null = null;
  let authMethod: "signed_token" | "session" = "session";

  if (token) {
    const verified = verifyPrivateMediaToken(token, { assetId: asset.id });
    if (!verified.valid) {
      return NextResponse.json({ error: verified.reason }, { status: 403 });
    }
    actorUserId = verified.claims.userId;
    authMethod = "signed_token";
  } else {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        role: true,
        status: true,
        isVerified: true,
        twoFactor: { select: { isEnabled: true } },
      },
    });
    if (!dbUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const decision = evaluateDomainAccess({
      actor: {
        userId: dbUser.id,
        role: dbUser.role,
        status: dbUser.status,
        verifiedLevel: dbUser.isVerified ? "EMAIL_OR_PHONE_VERIFIED" : "UNVERIFIED",
        twoFactorEnabled: Boolean(dbUser.twoFactor?.isEnabled),
        scopes: [],
      },
      resourceOwnerUserId: asset.ownerUserId,
      domain: asset.domain as ServiceDomain,
      action: "read",
    });
    // CeleMe: allow DM peers and group members on messages that reference this attachment.
    let threadParticipant = false;
    if (!decision.allowed && asset.domain === "messaging") {
      const shared = await prisma.userMessage.findFirst({
        where: {
          attachmentId: asset.id,
          OR: [{ senderId: dbUser.id }, { recipientId: dbUser.id }],
        },
        select: { id: true, threadId: true },
      });
      if (shared) {
        threadParticipant = true;
      } else {
        const anyMsg = await prisma.userMessage.findFirst({
          where: { attachmentId: asset.id },
          select: { threadId: true },
        });
        if (anyMsg?.threadId?.startsWith("group:")) {
          const groupId = anyMsg.threadId.slice("group:".length);
          const member = await prisma.celeMeGroupMember.findUnique({
            where: { groupId_userId: { groupId, userId: dbUser.id } },
            select: { id: true },
          });
          threadParticipant = Boolean(member);
        }
      }
    }
    if (!decision.allowed && !threadParticipant) {
      return NextResponse.json(
        { error: "Forbidden", reason: decision.reason },
        { status: 403 }
      );
    }
    actorUserId = dbUser.id;
  }

  if (!isMediaScanDeliverable(asset.scanStatus)) {
    return NextResponse.json(
      {
        error: "Attachment is unavailable due to security screening status",
        scanStatus: asset.scanStatus,
      },
      { status: 403 }
    );
  }

  const filePath = resolvePrivateMediaPath(asset.storageKey);
  if (!filePath || !fs.existsSync(filePath)) {
    return NextResponse.json({ error: "Media object not present in private storage" }, { status: 404 });
  }

  const stat = fs.statSync(filePath);
  const totalSize = stat.size;

  void createAuditLog({
    userId: actorUserId ?? undefined,
    action: "UPDATE",
    entity: "PrivateMediaAsset",
    entityId: asset.id,
    details: {
      event: "private_media_access",
      domain: asset.domain,
      authMethod,
      rangeRequested: Boolean(req.headers.get("range")),
    },
  });

  // Authorized byte-range support (e.g. voice notes & audio previews)
  const rangeHeader = req.headers.get("range");
  if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
    const [rawStart, rawEnd] = rangeHeader.replace("bytes=", "").split("-");
    const start = rawStart ? Number.parseInt(rawStart, 10) : 0;
    const end = rawEnd ? Math.min(totalSize - 1, Number.parseInt(rawEnd, 10)) : totalSize - 1;

    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= totalSize) {
      return new NextResponse(null, {
        status: 416,
        headers: {
          ...privateMediaResponseHeaders(asset.mimeType, 0),
          "Content-Range": `bytes */${totalSize}`,
        },
      });
    }

    const chunkLength = end - start + 1;
    const fd = fs.openSync(filePath, "r");
    const buffer = Buffer.alloc(chunkLength);
    try {
      fs.readSync(fd, buffer, 0, chunkLength, start);
    } finally {
      fs.closeSync(fd);
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 206,
      headers: {
        ...privateMediaResponseHeaders(asset.mimeType, chunkLength),
        "Content-Range": `bytes ${start}-${end}/${totalSize}`,
        "Content-Security-Policy": "sandbox",
      },
    });
  }

  const fileBytes = fs.readFileSync(filePath);
  return new NextResponse(new Uint8Array(fileBytes), {
    status: 200,
    headers: {
      ...privateMediaResponseHeaders(asset.mimeType, totalSize),
      "Content-Security-Policy": "sandbox",
    },
  });
}
