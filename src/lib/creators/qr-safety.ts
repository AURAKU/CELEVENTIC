import type { TemplateBlock, TemplateCanvas } from "@/types/template-engine";
import { CREATOR_PREVIEW_QR_TOKEN } from "./synthetic-preview";
import { assertNoCredentialPayload } from "./sanitize";

export interface QrSafetyIssue {
  code: string;
  message: string;
}

function hexLuminance(hex: string): number | null {
  const raw = hex.replace("#", "").trim();
  if (!/^[\da-fA-F]{6}$/.test(raw)) return null;
  const r = parseInt(raw.slice(0, 2), 16) / 255;
  const g = parseInt(raw.slice(2, 4), 16) / 255;
  const b = parseInt(raw.slice(4, 6), 16) / 255;
  const lin = [r, g, b].map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!;
}

function contrastRatio(a: string, b: string): number | null {
  const la = hexLuminance(a);
  const lb = hexLuminance(b);
  if (la == null || lb == null) return null;
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

function overlaps(a: TemplateBlock, b: TemplateBlock): boolean {
  const aw = a.width ?? a.size ?? 0;
  const ah = a.height ?? a.size ?? 0;
  const bw = b.width ?? b.size ?? 0;
  const bh = b.height ?? b.size ?? 0;
  return a.x < b.x + bw && a.x + aw > b.x && a.y < b.y + bh && a.y + ah > b.y;
}

/**
 * Ticket QR modules are owned by ticketing admission. Creators may place a
 * reserved QR frame only. Payload, entitlement, and scan identity stay
 * with EventOS / ticketing.
 */
export function validateCreatorQrSafety(input: {
  productType: string;
  canvas: TemplateCanvas;
  blocks: TemplateBlock[];
}): QrSafetyIssue[] {
  const issues: QrSafetyIssue[] = [];
  const qrBlocks = input.blocks.filter((block) => block.type === "qr");
  const isTicket = input.productType === "TICKET";

  if (isTicket && qrBlocks.length === 0) {
    issues.push({
      code: "qr_required",
      message: "Ticket templates must include a QR placement owned by ticketing.",
    });
  }

  for (const qr of qrBlocks) {
    const size = qr.size ?? qr.width ?? 0;
    if (size < 80) {
      issues.push({ code: "qr_too_small", message: `QR block ${qr.id} is too small for reliable scanning.` });
    }

    const quiet = Math.max(8, Math.round(size * 0.1));
    if (qr.x < quiet || qr.y < quiet) {
      issues.push({ code: "qr_quiet_zone", message: `QR block ${qr.id} needs a quiet zone from the canvas edge.` });
    }
    const right = qr.x + size + quiet;
    const bottom = qr.y + size + quiet;
    if (right > input.canvas.width || bottom > input.canvas.height) {
      issues.push({ code: "qr_quiet_zone", message: `QR block ${qr.id} overflows the quiet zone.` });
    }

    const others = input.blocks.filter((block) => block.id !== qr.id);
    if (others.some((block) => overlaps(qr, block))) {
      issues.push({ code: "qr_overlap", message: `QR block ${qr.id} overlaps another layer.` });
    }

    const fg = qr.color ?? "#111111";
    const bg = input.canvas.background || "#ffffff";
    const ratio = contrastRatio(fg, bg);
    if (ratio != null && ratio < 3) {
      issues.push({
        code: "qr_contrast",
        message: `QR block ${qr.id} contrast is too low against the canvas.`,
      });
    }

    const payload = qr.content || qr.variable || "";
    if (payload && payload !== CREATOR_PREVIEW_QR_TOKEN && !assertNoCredentialPayload(payload)) {
      issues.push({
        code: "qr_payload_locked",
        message: "Creators cannot set admission QR payloads. Use the synthetic preview token only.",
      });
    }

    if (isTicket && qr.locked === false) {
      issues.push({
        code: "qr_unlocked",
        message: "Ticket QR placement must stay locked so entitlements cannot be substituted.",
      });
    }
  }

  return issues;
}
