/**
 * Event package attachment.
 * A paid package is an entitlement. Create and update must not grant it
 * unless the package is free, the actor is a platform admin, the event
 * already holds that package, or a completed payment / paid invitation
 * order already unlocked it.
 */

import { prisma } from "@/lib/prisma";
import { hasFullPackageAccess } from "@/lib/access/package-access";
import { EVENT_PACKAGE_SLUG_FOR_INVITATION } from "@/lib/packages/invitation-entitlements";

export const PAID_PACKAGE_ATTACH_REFUSAL =
  "Paid packages attach only after payment is completed. Choose the free package, or finish checkout first.";

export class PackageAttachError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(
    message = PAID_PACKAGE_ATTACH_REFUSAL,
    status = 402,
    code = "PACKAGE_PAYMENT_REQUIRED"
  ) {
    super(message);
    this.name = "PackageAttachError";
    this.status = status;
    this.code = code;
  }
}

export function packagePriceAmount(price: unknown): number {
  if (price == null) return 0;
  if (typeof price === "number") return Number.isFinite(price) ? price : 0;
  if (typeof price === "string") {
    const parsed = Number(price);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof price === "object" && price !== null && "toNumber" in price) {
    const parsed = (price as { toNumber: () => number }).toNumber();
    return Number.isFinite(parsed) ? parsed : 0;
  }
  const parsed = Number(price);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function isPaidPackagePrice(price: unknown): boolean {
  return packagePriceAmount(price) > 0;
}

export function paymentMetadataUnlocksPackage(
  metadata: unknown,
  pkg: { id: string; slug: string }
): boolean {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return false;
  const record = metadata as Record<string, unknown>;
  const marked = [record.packageId, record.packageSlug, record.eventPackageId, record.eventPackageSlug]
    .filter((value): value is string => typeof value === "string" && value.length > 0);
  if (marked.length === 0) return false;
  return marked.includes(pkg.id) || marked.includes(pkg.slug);
}

export function paidPackageAttachDecision(input: {
  price: unknown;
  role: string | null | undefined;
  alreadyAttached: boolean;
  paymentUnlocked: boolean;
}): { allowed: boolean; reason: "free" | "admin" | "already-attached" | "paid" | "payment-required" } {
  if (!isPaidPackagePrice(input.price)) return { allowed: true, reason: "free" };
  if (input.alreadyAttached) return { allowed: true, reason: "already-attached" };
  if (hasFullPackageAccess(input.role)) return { allowed: true, reason: "admin" };
  if (input.paymentUnlocked) return { allowed: true, reason: "paid" };
  return { allowed: false, reason: "payment-required" };
}

function invitationSlugsForEventPackage(eventSlug: string): string[] {
  const slugs = new Set<string>([eventSlug]);
  for (const [invitationSlug, mapped] of Object.entries(EVENT_PACKAGE_SLUG_FOR_INVITATION)) {
    if (mapped === eventSlug) slugs.add(invitationSlug);
  }
  return [...slugs];
}

export async function userHasPaidPackageUnlock(userId: string, pkg: { id: string; slug: string }): Promise<boolean> {
  const invitationSlugs = invitationSlugsForEventPackage(pkg.slug);
  const [paidOrder, paidPayment] = await Promise.all([
    prisma.invitationOrder.findFirst({
      where: {
        userId,
        packageSlug: { in: invitationSlugs },
        status: { in: ["PAID", "IN_PRODUCTION", "REVISION_REQUESTED", "APPROVED", "PUBLISHED"] },
      },
      select: { id: true },
    }),
    prisma.payment.findFirst({
      where: {
        userId,
        purpose: "EVENT_PACKAGE",
        status: "SUCCESSFUL",
      },
      select: { id: true, metadata: true },
    }),
  ]);
  if (paidOrder) return true;
  if (!paidPayment) return false;
  return paymentMetadataUnlocksPackage(paidPayment.metadata, pkg);
}

export async function resolveEventPackage(packageIdOrSlug?: string | null) {
  if (!packageIdOrSlug?.trim()) return null;
  return prisma.eventPackage.findFirst({
    where: { OR: [{ id: packageIdOrSlug }, { slug: packageIdOrSlug }] },
  });
}

export async function assertEventPackageAttachAllowed(input: {
  userId: string;
  role: string | null | undefined;
  packageIdOrSlug?: string | null;
  currentPackageId?: string | null;
}): Promise<{ id: string; slug: string; price: unknown } | null> {
  const pkg = await resolveEventPackage(input.packageIdOrSlug);
  if (!pkg) {
    if (input.packageIdOrSlug?.trim()) {
      throw new PackageAttachError("That package is not available.", 404, "PACKAGE_NOT_FOUND");
    }
    return null;
  }

  const paymentUnlocked = isPaidPackagePrice(pkg.price)
    ? await userHasPaidPackageUnlock(input.userId, pkg)
    : false;
  const decision = paidPackageAttachDecision({
    price: pkg.price,
    role: input.role,
    alreadyAttached: Boolean(input.currentPackageId && input.currentPackageId === pkg.id),
    paymentUnlocked,
  });
  if (!decision.allowed) throw new PackageAttachError();
  return pkg;
}
