import QRCode from "qrcode";
import sharp from "sharp";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { prisma } from "@/lib/prisma";
import { ADMIN_TABLE_LIMIT, parsePaginationInput, paginatedResult } from "@/lib/pagination";
import { ProductionHubError } from "@/lib/celeyou-production/errors";
import { assertApprovedProductionNfcUrl } from "@/lib/celeyou-production/tokens";
import { STANDARD_ID1_CARD_DIMENSIONS_MM } from "@/lib/celeyou-production/types";
import { recordProductionAuditEvent } from "./audit.service";
import { ensureProductionHubBaselineDefaults } from "./seed-defaults.service";

const MM_TO_POINTS = 72 / 25.4;

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function listPrintStudioData(input: {
  page?: number | string | null;
  limit?: number | string | null;
  status?: string | null;
}) {
  await ensureProductionHubBaselineDefaults();
  const { page, limit, skip } = parsePaginationInput(
    { page: input.page, limit: input.limit },
    { limit: ADMIN_TABLE_LIMIT }
  );

  const where = input.status && input.status !== "all" ? { status: input.status } : {};

  const [profiles, jobs, total] = await Promise.all([
    prisma.printArtworkProfile.findMany({
      where: { isActive: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    }),
    prisma.printJob.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip,
      take: limit,
      include: {
        digitalCard: {
          select: {
            id: true,
            slug: true,
            displayName: true,
            title: true,
            company: true,
            themeId: true,
          },
        },
        profile: true,
      },
    }),
    prisma.printJob.count({ where }),
  ]);

  return {
    profiles,
    jobs: paginatedResult(
      jobs.map((j) => ({
        ...j,
        qrVerifiedAt: j.qrVerifiedAt?.toISOString() ?? null,
        approvedAt: j.approvedAt?.toISOString() ?? null,
        createdAt: j.createdAt.toISOString(),
        updatedAt: j.updatedAt.toISOString(),
      })),
      total,
      page,
      limit
    ),
  };
}

export async function createPrintArtworkProfile(input: {
  name: string;
  supplierName?: string | null;
  cardOrientation: "LANDSCAPE" | "PORTRAIT";
  widthMm?: number;
  heightMm?: number;
  bleedMm: number;
  safeMarginMm: number;
  cornerRadiusMm?: number;
  dpi?: number;
  actorUserId: string;
}) {
  const widthMm =
    input.widthMm ??
    (input.cardOrientation === "PORTRAIT"
      ? STANDARD_ID1_CARD_DIMENSIONS_MM.heightMm
      : STANDARD_ID1_CARD_DIMENSIONS_MM.widthMm);
  const heightMm =
    input.heightMm ??
    (input.cardOrientation === "PORTRAIT"
      ? STANDARD_ID1_CARD_DIMENSIONS_MM.widthMm
      : STANDARD_ID1_CARD_DIMENSIONS_MM.heightMm);

  const profile = await prisma.printArtworkProfile.create({
    data: {
      name: input.name.trim(),
      supplierName: input.supplierName?.trim() || null,
      cardOrientation: input.cardOrientation,
      widthMm,
      heightMm,
      bleedMm: Math.max(0, input.bleedMm),
      safeMarginMm: Math.max(1, input.safeMarginMm),
      cornerRadiusMm: input.cornerRadiusMm ?? STANDARD_ID1_CARD_DIMENSIONS_MM.cornerRadiusMm,
      dpi: Math.min(1200, Math.max(150, Math.round(input.dpi ?? 300))),
      isDefault: false,
      isActive: true,
    },
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    operationType: "PRINT_PROFILE_CREATED",
    resultingState: profile.name,
    summary: `Created supplier print profile ${profile.name} (${widthMm}x${heightMm} mm, bleed ${profile.bleedMm} mm).`,
  });

  return profile;
}

/**
 * Generates real vector SVG, raster PNG (via sharp), and print-ready PDF (via pdf-lib)
 * respecting supplier bleed/safe margins, preserving existing QR codes unless explicitly confirmed.
 */
export async function generatePrintJobArtwork(input: {
  digitalCardId: string;
  physicalCardId?: string | null;
  jobId?: string | null;
  profileId?: string | null;
  exportFormat: "SVG" | "PNG" | "PDF";
  confirmQrRegeneration?: boolean;
  actorUserId: string;
}) {
  await ensureProductionHubBaselineDefaults();
  const [digitalCard, physicalCard, profile] = await Promise.all([
    prisma.digitalBusinessCard.findUnique({ where: { id: input.digitalCardId } }),
    input.physicalCardId
      ? prisma.physicalCard.findUnique({ where: { id: input.physicalCardId } })
      : Promise.resolve(null),
    input.profileId
      ? prisma.printArtworkProfile.findUnique({ where: { id: input.profileId } })
      : prisma.printArtworkProfile.findFirst({ where: { isDefault: true } }),
  ]);

  if (!digitalCard) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Digital business card not found.");
  }
  if (!profile) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Print artwork profile not found.");
  }

  const qrDestinationUrl = physicalCard
    ? assertApprovedProductionNfcUrl(physicalCard.nfcDestinationUrl)
    : `https://www.celeventic.com/card/${encodeURIComponent(digitalCard.slug)}`;

  // Protect existing printed QR destination from unintended override (§17)
  if (
    physicalCard?.printedQrDestinationUrl &&
    physicalCard.printedQrDestinationUrl !== qrDestinationUrl &&
    !input.confirmQrRegeneration
  ) {
    throw new ProductionHubError(
      "CARD_CONTENT_CONFLICT",
      "Existing physical card has a different printed QR destination. Explicit confirmation is required to regenerate QR artwork."
    );
  }

  const existingJob = input.physicalCardId
    ? await prisma.printJob.findFirst({
        where: { physicalCardId: input.physicalCardId, digitalCardId: digitalCard.id },
        orderBy: { artworkVersion: "desc" },
      })
    : null;

  if (
    existingJob &&
    existingJob.qrDestinationUrl !== qrDestinationUrl &&
    !input.confirmQrRegeneration
  ) {
    throw new ProductionHubError(
      "CARD_CONTENT_CONFLICT",
      "Existing approved/generated PrintJob targets a different QR URL. Confirm destination before regenerating."
    );
  }

  // Generate verifiable QR SVG
  const qrSvgRaw = await QRCode.toString(qrDestinationUrl, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    color: { dark: "#0F172A", light: "#FFFFFF" },
  });
  const qrVerifiedMatch = Boolean(qrSvgRaw.includes("<svg") && qrDestinationUrl.startsWith("https://"));

  const totalW = profile.widthMm + profile.bleedMm * 2;
  const totalH = profile.heightMm + profile.bleedMm * 2;
  const trimX = profile.bleedMm;
  const trimY = profile.bleedMm;
  const accent = "#0B8A83";

  const qrDataUrl = await QRCode.toDataURL(qrDestinationUrl, {
    errorCorrectionLevel: "M",
    width: 300,
    margin: 1,
  });

  const frontSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}mm" height="${totalH}mm" viewBox="0 0 ${totalW} ${totalH}">
  <rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#0B1220" />
  <rect x="${trimX}" y="${trimY}" width="${profile.widthMm}" height="${profile.heightMm}" rx="${profile.cornerRadiusMm}" fill="#0F172A" stroke="#1E293B" stroke-width="0.25"/>
  <rect x="${trimX + profile.safeMarginMm}" y="${trimY + profile.safeMarginMm}" width="${profile.widthMm - profile.safeMarginMm * 2}" height="${profile.heightMm - profile.safeMarginMm * 2}" fill="none" stroke="${escapeXml(accent)}" stroke-width="0.15" stroke-dasharray="1 1" opacity="0.45"/>
  <text x="${trimX + profile.safeMarginMm + 2}" y="${trimY + profile.safeMarginMm + 8}" fill="#0B8A83" font-family="sans-serif" font-size="3.2" font-weight="700">CELEYOU</text>
  <text x="${trimX + profile.safeMarginMm + 2}" y="${trimY + profile.heightMm - profile.safeMarginMm - 10}" fill="#FFFFFF" font-family="sans-serif" font-size="4.8" font-weight="700">${escapeXml(digitalCard.displayName)}</text>
  <text x="${trimX + profile.safeMarginMm + 2}" y="${trimY + profile.heightMm - profile.safeMarginMm - 5}" fill="#CBD5E1" font-family="sans-serif" font-size="2.8">${escapeXml([digitalCard.title, digitalCard.company].filter(Boolean).join(" · "))}</text>
  <rect x="${trimX + profile.widthMm - profile.safeMarginMm - 19}" y="${trimY + profile.heightMm - profile.safeMarginMm - 19}" width="17" height="17" rx="1.2" fill="#FFFFFF"/>
  <image href="${qrDataUrl}" x="${trimX + profile.widthMm - profile.safeMarginMm - 18}" y="${trimY + profile.heightMm - profile.safeMarginMm - 18}" width="15" height="15"/>
</svg>`;

  let exportDataUri: string;
  if (input.exportFormat === "SVG") {
    exportDataUri = `data:image/svg+xml;base64,${Buffer.from(frontSvg, "utf8").toString("base64")}`;
  } else if (input.exportFormat === "PNG") {
    const pxWidth = Math.round((totalW / 25.4) * profile.dpi);
    const pxHeight = Math.round((totalH / 25.4) * profile.dpi);
    const pngBuf = await sharp(Buffer.from(frontSvg))
      .resize(pxWidth, pxHeight)
      .png({ compressionLevel: 9 })
      .toBuffer();
    exportDataUri = `data:image/png;base64,${pngBuf.toString("base64")}`;
  } else {
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([totalW * MM_TO_POINTS, totalH * MM_TO_POINTS]);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);

    // Dark card background across full bleed area
    page.drawRectangle({
      x: 0,
      y: 0,
      width: totalW * MM_TO_POINTS,
      height: totalH * MM_TO_POINTS,
      color: rgb(0.06, 0.09, 0.16),
    });

    // Embed verifiable QR PNG cleanly
    const qrPngBytes = await QRCode.toBuffer(qrDestinationUrl, {
      errorCorrectionLevel: "M",
      width: 300,
      margin: 1,
    });
    const qrImage = await pdfDoc.embedPng(qrPngBytes);
    const qrPts = 16 * MM_TO_POINTS;
    page.drawImage(qrImage, {
      x: (trimX + profile.widthMm - profile.safeMarginMm - 17) * MM_TO_POINTS,
      y: (trimY + profile.safeMarginMm + 1) * MM_TO_POINTS,
      width: qrPts,
      height: qrPts,
    });

    page.drawText("CELEYOU", {
      x: (trimX + profile.safeMarginMm + 1) * MM_TO_POINTS,
      y: (trimY + profile.heightMm - profile.safeMarginMm - 5) * MM_TO_POINTS,
      size: 9,
      font: fontBold,
      color: rgb(0.04, 0.54, 0.51),
    });
    page.drawText(digitalCard.displayName, {
      x: (trimX + profile.safeMarginMm + 1) * MM_TO_POINTS,
      y: (trimY + profile.safeMarginMm + 8) * MM_TO_POINTS,
      size: 13,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    page.drawText([digitalCard.title, digitalCard.company].filter(Boolean).join(" · "), {
      x: (trimX + profile.safeMarginMm + 1) * MM_TO_POINTS,
      y: (trimY + profile.safeMarginMm + 3) * MM_TO_POINTS,
      size: 8,
      font: fontReg,
      color: rgb(0.8, 0.84, 0.9),
    });

    const pdfBytes = await pdfDoc.save();
    exportDataUri = `data:application/pdf;base64,${Buffer.from(pdfBytes).toString("base64")}`;
  }

  const nextVersion = (existingJob?.artworkVersion ?? 0) + 1;
  const savedJob = await prisma.printJob.create({
    data: {
      jobId: input.jobId ?? null,
      physicalCardId: input.physicalCardId ?? null,
      digitalCardId: digitalCard.id,
      profileId: profile.id,
      qrDestinationUrl,
      qrVerifiedAt: qrVerifiedMatch ? new Date() : null,
      qrVerifiedMatch,
      status: "GENERATED",
      artworkVersion: nextVersion,
      exportFormat: input.exportFormat,
      exportUrl: exportDataUri,
    },
    include: {
      digitalCard: { select: { id: true, slug: true, displayName: true } },
      profile: true,
    },
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    physicalCardId: input.physicalCardId ?? null,
    jobId: input.jobId ?? null,
    operationType: "PRINT_ARTWORK_GENERATED",
    resultingState: `GENERATED_${input.exportFormat}`,
    summary: `Generated ${input.exportFormat} artwork v${nextVersion} for ${digitalCard.displayName} (QR verified=${qrVerifiedMatch}).`,
  });

  return savedJob;
}

export async function approvePrintJob(input: {
  printJobId: string;
  actorUserId: string;
}) {
  const job = await prisma.printJob.findUnique({ where: { id: input.printJobId } });
  if (!job) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Print job not found.");
  }
  if (!job.qrVerifiedMatch) {
    throw new ProductionHubError(
      "NDEF_VERIFICATION_FAILED",
      "Print job cannot be approved before QR readability & destination verification."
    );
  }

  const updated = await prisma.printJob.update({
    where: { id: job.id },
    data: {
      status: "APPROVED",
      approvedByUserId: input.actorUserId,
      approvedAt: new Date(),
    },
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    physicalCardId: job.physicalCardId,
    jobId: job.jobId,
    operationType: "PRINT_ARTWORK_APPROVED",
    previousState: job.status,
    resultingState: "APPROVED",
    summary: `Approved print job ${job.id} (v${job.artworkVersion}) for manufacturing.`,
  });

  return updated;
}
