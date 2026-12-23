import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasFullPackageAccess } from "@/lib/access/package-access";
import { publicBillingSlugs } from "@/lib/packages/invitation-entitlements";
import { getCatalogInvitationPackages } from "@/lib/invitation-mvp/packages";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;
  const adminFullAccess = hasFullPackageAccess(session.user.role);
  const allowed = new Set(publicBillingSlugs());

  const [org, packages, eventCount, payments, paymentGroups, celeYouCards, walletAgg] =
    await Promise.all([
      prisma.organization.findFirst({
        where: { users: { some: { id: userId } } },
        select: { plan: true, name: true },
      }),
      prisma.eventPackage.findMany({
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          slug: true,
          price: true,
          guestLimit: true,
          invitationLimit: true,
          features: true,
        },
      }),
      prisma.event.count({ where: { organizerId: userId } }),
      prisma.payment.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          purpose: true,
          status: true,
          amount: true,
          currency: true,
          reference: true,
          createdAt: true,
        },
      }),
      prisma.payment.groupBy({
        by: ["status"],
        where: { userId },
        _count: { _all: true },
      }),
      prisma.digitalBusinessCard.findMany({
        where: { userId, deletedAt: null },
        orderBy: { updatedAt: "desc" },
        take: 8,
        select: {
          id: true,
          displayName: true,
          slug: true,
          subscriptionStatus: true,
          subscriptionExpiresAt: true,
          isPublished: true,
        },
      }),
      prisma.wallet.aggregate({
        where: { event: { organizerId: userId } },
        _sum: { balance: true, revenue: true },
        _count: { _all: true },
      }),
    ]);

  const visiblePackages = packages.filter((pkg) => allowed.has(pkg.slug));
  const planSlug = adminFullAccess ? "admin-full" : org?.plan ?? "starter";
  const currentPackage =
    packages.find((pkg) => pkg.slug === planSlug) ??
    packages.find((pkg) => pkg.slug === "starter") ??
    null;

  const statusCounts = {
    SUCCESSFUL: 0,
    PENDING: 0,
    FAILED: 0,
    REFUNDED: 0,
    DISPUTED: 0,
  };
  for (const row of paymentGroups) {
    if (row.status in statusCounts) {
      statusCounts[row.status as keyof typeof statusCounts] = row._count._all;
    }
  }

  return NextResponse.json({
    success: true,
    data: {
      currentPlan: planSlug,
      currentPlanName: adminFullAccess
        ? "Admin · full access"
        : currentPackage?.name ?? planSlug,
      currentPlanGuestLimit: currentPackage?.guestLimit ?? null,
      currentPlanInvitationLimit: currentPackage?.invitationLimit ?? null,
      organizationName: org?.name ?? null,
      eventCount,
      packages: (visiblePackages.length > 0 ? visiblePackages : packages).map((pkg) => ({
        id: pkg.id,
        name: pkg.name,
        slug: pkg.slug,
        price: Number(pkg.price),
        guestLimit: pkg.guestLimit,
        invitationLimit: pkg.invitationLimit,
      })),
      invitationPackages: getCatalogInvitationPackages().map((pkg) => ({
        slug: pkg.slug,
        name: pkg.name,
        priceGhs: pkg.priceGhs,
        guestCapacity: pkg.guestCapacity ?? null,
        quoteOnly: pkg.quoteOnly === true,
        ctaLabel: pkg.ctaLabel ?? null,
        popular: pkg.popular === true,
      })),
      payments: payments.map((p) => ({
        id: p.id,
        purpose: p.purpose,
        status: p.status,
        amount: Number(p.amount),
        currency: p.currency,
        reference: p.reference,
        createdAt: p.createdAt.toISOString(),
      })),
      statusCounts,
      paymentTotal: Object.values(statusCounts).reduce((a, b) => a + b, 0),
      celeYou: {
        cardCount: celeYouCards.length,
        cards: celeYouCards.map((card) => ({
          id: card.id,
          displayName: card.displayName,
          slug: card.slug,
          subscriptionStatus: card.subscriptionStatus,
          subscriptionExpiresAt: card.subscriptionExpiresAt?.toISOString() ?? null,
          isPublished: card.isPublished,
        })),
      },
      wallets: {
        eventWalletCount: walletAgg._count._all,
        balanceTotal: Number(walletAgg._sum.balance ?? 0),
        revenueTotal: Number(walletAgg._sum.revenue ?? 0),
      },
      adminFullAccess,
    },
  });
}
