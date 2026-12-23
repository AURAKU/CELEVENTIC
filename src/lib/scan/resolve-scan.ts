/**
 * Resolve a scanned code for the signed-in user.
 *
 * Classification is pure. Access uses the same event and admin checks as the
 * rest of the product: verifyEventAccess, requireEventPermission(SCAN_QR),
 * and canAccessAdminPanel. This does not check a guest in or move money.
 */

import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canAccessAdminPanel } from "@/lib/rbac";
import { verifyEventAccess, requireEventPermission } from "@/lib/event-access";
import { EventPermissionKey } from "@/lib/workspace/permission-keys";
import { isEffectivelyPublic, isPublicGuestSurface } from "@/lib/discovery/billboard-visibility";
import { publicSalesAccess, readCommercialPolicy } from "@/lib/tickets/commercial-campaign";
import { ADMISSION_QR_TYPES, type QrIntentType } from "@/lib/qr/qr-types";
import { hashPassToken, verifyPassTokenSignature } from "@/lib/admission/pass-token";
import {
  applyScanAccess,
  classifyCeleventicQr,
  type ScanGrants,
  type ScanResolution,
} from "@/lib/scan/classify-celeventic-qr";

async function canOpenEvent(eventId: string, actor: { id: string; role: UserRole }): Promise<boolean> {
  try {
    await verifyEventAccess(eventId, actor.id, actor.role);
    return true;
  } catch {
    return false;
  }
}

async function canScanEvent(eventId: string, actor: { id: string; role: UserRole }): Promise<boolean> {
  try {
    await requireEventPermission(eventId, actor.id, actor.role, EventPermissionKey.SCAN_QR);
    return true;
  } catch {
    return false;
  }
}

async function salesPageIsPublic(slug: string): Promise<{ open: boolean; eventId: string | null }> {
  const event = await prisma.event.findUnique({
    where: { slug },
    select: {
      id: true,
      status: true,
      isPublic: true,
      publicBillboardOverride: true,
      tickets: { where: { status: "PAID" }, select: { eligibilityJson: true } },
    },
  });
  if (!event) return { open: false, eventId: null };
  const listedPublicly = isEffectivelyPublic(event);
  const visible = event.tickets.some((ticket) => {
    const policy = readCommercialPolicy(ticket.eligibilityJson);
    return (
      publicSalesAccess({
        eventStatus: event.status,
        isPublic: listedPublicly,
        visibility: policy.visibility,
      }) !== "hidden"
    );
  });
  const legacy = publicSalesAccess({
    eventStatus: event.status,
    isPublic: listedPublicly,
    visibility: null,
  });
  return { open: visible || legacy !== "hidden", eventId: event.id };
}

async function siteIsPublic(slug: string): Promise<{ open: boolean; eventId: string | null }> {
  const event = await prisma.event.findUnique({
    where: { slug },
    select: { id: true, status: true, isPublic: true, publicBillboardOverride: true },
  });
  if (!event) return { open: false, eventId: null };
  return { open: isPublicGuestSurface(event), eventId: event.id };
}

type KnownCredential = { kind: "admission" | "guest"; eventId: string };

/** Optional seams for unit tests. Production callers omit this. */
export type ResolveScanAuthDeps = {
  canOpenEvent?: (eventId: string, actor: { id: string; role: UserRole }) => Promise<boolean>;
  canScanEvent?: (eventId: string, actor: { id: string; role: UserRole }) => Promise<boolean>;
  knownCredential?: (token: string) => Promise<KnownCredential | null>;
  salesPageIsPublic?: (slug: string) => Promise<{ open: boolean; eventId: string | null }>;
  siteIsPublic?: (slug: string) => Promise<{ open: boolean; eventId: string | null }>;
  canAccessAdminPanel?: (role: UserRole) => boolean;
};

/**
 * Door destination only for an admission credential, never an invitation.
 * Selects ids only, so a miss cannot leak a guest or event name.
 */
async function knownCredential(token: string): Promise<KnownCredential | null> {
  try {
    if (verifyPassTokenSignature(token)) {
      const pass = await prisma.guestPass.findUnique({
        where: { tokenHash: hashPassToken(token) },
        select: { eventId: true },
      });
      return pass ? { kind: "admission", eventId: pass.eventId } : null;
    }
  } catch {
    return null;
  }

  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;

  const qr = await prisma.qrCode.findUnique({
    where: { token },
    select: { eventId: true, type: true },
  });
  if (qr) {
    return ADMISSION_QR_TYPES.includes(qr.type as QrIntentType)
      ? { kind: "admission", eventId: qr.eventId }
      : { kind: "guest", eventId: qr.eventId };
  }

  const guest = await prisma.guest.findFirst({
    where: { qrToken: token },
    select: { eventId: true },
  });
  if (guest) return { kind: "guest", eventId: guest.eventId };

  const memory = await prisma.eventMemoryToken.findUnique({
    where: { token },
    select: { eventId: true, isRevoked: true, expiresAt: true },
  });
  if (!memory || memory.isRevoked) return null;
  if (memory.expiresAt && memory.expiresAt < new Date()) return null;
  return { kind: "guest", eventId: memory.eventId };
}

export async function resolveCeleventicScan(
  raw: string,
  actor: { id: string; role: UserRole },
  deps: ResolveScanAuthDeps = {}
): Promise<ScanResolution> {
  const openEvent = deps.canOpenEvent ?? canOpenEvent;
  const scanEvent = deps.canScanEvent ?? canScanEvent;
  const lookupCredential = deps.knownCredential ?? knownCredential;
  const salesPublic = deps.salesPageIsPublic ?? salesPageIsPublic;
  const sitePublic = deps.siteIsPublic ?? siteIsPublic;
  const adminOk = deps.canAccessAdminPanel ?? canAccessAdminPanel;

  const input = classifyCeleventicQr(raw);
  const grants: ScanGrants = {
    allowAdmin: false,
    allowEvent: false,
    allowGate: false,
    eventIsPublic: null,
    organizerHref: null,
    gateHref: null,
  };

  if (input.requiresGrant === "admin") {
    grants.allowAdmin = adminOk(actor.role);
  }

  if (input.requiresGrant === "event" && input.eventId) {
    grants.allowEvent = await openEvent(input.eventId, actor);
  }

  if (input.requiresGrant === "event_visibility" && input.eventSlug && input.eventSurface) {
    const visibility =
      input.eventSurface === "site"
        ? await sitePublic(input.eventSlug)
        : await salesPublic(input.eventSlug);
    grants.eventIsPublic = visibility.open;
    if (!visibility.open && visibility.eventId && (await openEvent(visibility.eventId, actor))) {
      grants.allowEvent = true;
      grants.organizerHref = `/dashboard/events/${visibility.eventId}`;
    }
  }

  if (input.requiresGrant === "gate_only" && input.eventId) {
    if (await scanEvent(input.eventId, actor)) {
      grants.allowGate = true;
      grants.gateHref = `/dashboard/qr-admission?eventId=${input.eventId}`;
    }
  }

  if (input.gateToken && input.requiresGrant === "none") {
    const record = await lookupCredential(input.gateToken);
    if (!record) {
      return {
        outcome: "refused",
        kind: "unknown",
        label: "Unknown code",
        message: "This code is not an active Celeventic pass. Nothing was opened.",
        href: null,
      };
    }
    if (record.kind === "admission" && (await scanEvent(record.eventId, actor))) {
      grants.allowGate = true;
      grants.gateHref = `/dashboard/qr-admission?eventId=${record.eventId}`;
    }
  }

  return applyScanAccess(input, grants);
}
