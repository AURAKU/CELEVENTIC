/**
 * Privacy-Preserving Recipient Identification & Immutable Binding (Phase 10.2D).
 *
 * Resolves recipients across:
 * - CeleID (internal userId)
 * - CeleYou username / card slug (`@username` or `username`)
 * - Verified phone number (exact match only)
 * - Existing CeleMe / CeleYou contact
 * - Personal Receive QR (`cele://v1/pay-receive/<token>`)
 * - Merchant Receive QR (`cele://v1/merchant/<token>`)
 *
 * Security invariants:
 * - ALWAYS binds financial transactions to immutable internal `recipientUserId`
 * - Exact match ONLY (anti-enumeration; never wildcard search across emails/phones)
 * - Masks phone numbers and hides raw emails from unlinked strangers
 */

import { prisma } from "@/lib/prisma";
import { parseEcosystemQrPayload } from "@/lib/ecosystem/qr-namespaces";
import { CeleWalletError } from "@/lib/celewallet/pg-pool";

export type RecipientLookupMethod =
  | "CELEID"
  | "CELEYOU_USERNAME"
  | "VERIFIED_PHONE"
  | "CELEME_PARTICIPANT"
  | "PERSONAL_QR"
  | "MERCHANT_QR";

export interface ResolvedWalletRecipient {
  immutableUserId: string;
  accountType: "PERSONAL_USER" | "VERIFIED_MERCHANT";
  displayName: string;
  verifiedHandle: string | null;
  maskedHint: string;
  lookupMethod: RecipientLookupMethod;
  resolvedAtIso: string;
}

function maskPhoneHint(phone: string): string {
  const digits = phone.replace(/\s+/g, "");
  if (digits.length <= 4) return "****";
  return `${digits.slice(0, 4)}***${digits.slice(-2)}`;
}

function normalizePhoneCandidates(raw: string): string[] {
  const cleaned = raw.replace(/[\s()-]/g, "");
  const out = new Set<string>([cleaned]);
  if (/^0\d{9}$/.test(cleaned)) {
    out.add(`+233${cleaned.slice(1)}`);
    out.add(`233${cleaned.slice(1)}`);
  } else if (/^\+233\d{9}$/.test(cleaned)) {
    out.add(`0${cleaned.slice(4)}`);
  }
  return [...out];
}

export async function resolveWalletRecipient(input: {
  callerUserId: string;
  identifier: string;
}): Promise<ResolvedWalletRecipient> {
  const raw = input.identifier.trim();
  if (!raw || raw.length > 160) {
    throw new CeleWalletError("VALIDATION_ERROR", "Provide a valid CeleYou handle, CeleID, phone, or QR.", 400);
  }

  let method: RecipientLookupMethod = "CELEYOU_USERNAME";
  let targetUser:
    | {
        id: string;
        name: string;
        username: string | null;
        phone: string | null;
        phoneVerified: Date | null;
        status: string;
        role: string;
      }
    | null = null;
  let accountType: "PERSONAL_USER" | "VERIFIED_MERCHANT" = "PERSONAL_USER";

  // 1. Dedicated QR payload
  if (raw.startsWith("cele://") || raw.startsWith("https://")) {
    const parsedQr = parseEcosystemQrPayload(raw);
    if (!parsedQr.valid || !parsedQr.token) {
      throw new CeleWalletError("VALIDATION_ERROR", "Unrecognized or invalid payment QR payload.", 400);
    }
    if (parsedQr.namespace === "personal_receive" || parsedQr.namespace === "celeyou_profile") {
      method = "PERSONAL_QR";
      const card = await prisma.digitalBusinessCard.findFirst({
        where: {
          deletedAt: null,
          OR: [{ slug: parsedQr.token }, { publicToken: parsedQr.token }, { userId: parsedQr.token }],
        },
        select: {
          user: {
            select: { id: true, name: true, username: true, phone: true, phoneVerified: true, status: true, role: true },
          },
        },
      });
      targetUser = card?.user ?? null;
      if (!targetUser && parsedQr.namespace === "personal_receive") {
        targetUser = await prisma.user.findFirst({
          where: { id: parsedQr.token, status: "ACTIVE" },
          select: { id: true, name: true, username: true, phone: true, phoneVerified: true, status: true, role: true },
        });
      }
    } else if (parsedQr.namespace === "merchant_receive") {
      method = "MERCHANT_QR";
      accountType = "VERIFIED_MERCHANT";
      const vendor = await prisma.vendor.findFirst({
        where: { OR: [{ id: parsedQr.token }, { userId: parsedQr.token }] },
        select: {
          businessName: true,
          user: {
            select: { id: true, name: true, username: true, phone: true, phoneVerified: true, status: true, role: true },
          },
        },
      });
      if (vendor?.user) {
        targetUser = { ...vendor.user, name: vendor.businessName || vendor.user.name };
      }
    } else {
      throw new CeleWalletError(
        "VALIDATION_ERROR",
        `QR namespace ${parsedQr.namespace} does not identify a wallet recipient.`,
        400
      );
    }
  } else if (/^\+?\d[\d\s()-]{7,18}$/.test(raw)) {
    // 2. Exact verified phone match (or existing phone match if verified)
    method = "VERIFIED_PHONE";
    const candidates = normalizePhoneCandidates(raw);
    targetUser = await prisma.user.findFirst({
      where: { phone: { in: candidates }, status: "ACTIVE" },
      select: { id: true, name: true, username: true, phone: true, phoneVerified: true, status: true, role: true },
    });
    if (targetUser && !targetUser.phoneVerified) {
      // Only permit unverified phone if the caller already has a CeleMe conversation with them
      const existingThread = await prisma.userMessage.findFirst({
        where: {
          OR: [
            { senderId: input.callerUserId, recipientId: targetUser.id },
            { senderId: targetUser.id, recipientId: input.callerUserId },
          ],
        },
        select: { id: true },
      });
      if (!existingThread) {
        targetUser = null;
      }
    }
  } else {
    // 3. CeleYou @username / slug OR CeleID (exact match)
    const handle = raw.replace(/^@+/, "").toLowerCase();
    targetUser = await prisma.user.findFirst({
      where: {
        status: "ACTIVE",
        OR: [{ id: raw }, { username: handle }],
      },
      select: { id: true, name: true, username: true, phone: true, phoneVerified: true, status: true, role: true },
    });

    if (targetUser) {
      method = targetUser.id === raw ? "CELEID" : "CELEYOU_USERNAME";
    } else {
      const card = await prisma.digitalBusinessCard.findFirst({
        where: { slug: handle, deletedAt: null },
        select: {
          slug: true,
          displayName: true,
          user: {
            select: { id: true, name: true, username: true, phone: true, phoneVerified: true, status: true, role: true },
          },
        },
      });
      if (card?.user && card.user.status === "ACTIVE") {
        targetUser = { ...card.user, username: card.user.username ?? card.slug };
        method = "CELEYOU_USERNAME";
      }
    }
  }

  if (!targetUser || targetUser.status !== "ACTIVE") {
    // Generic non-enumerating error
    throw new CeleWalletError(
      "NOT_FOUND",
      "No active verified Celeventic recipient matched that identifier.",
      404
    );
  }

  if (targetUser.id === input.callerUserId) {
    throw new CeleWalletError("VALIDATION_ERROR", "You cannot transfer funds to yourself.", 400);
  }

  const verifiedHandle = targetUser.username ? `@${targetUser.username}` : null;
  const maskedHint = targetUser.phone
    ? maskPhoneHint(targetUser.phone)
    : verifiedHandle ?? `CeleID ···${targetUser.id.slice(-4)}`;

  return {
    immutableUserId: targetUser.id,
    accountType,
    displayName: targetUser.name,
    verifiedHandle,
    maskedHint,
    lookupMethod: method,
    resolvedAtIso: new Date().toISOString(),
  };
}
