import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { paginatedResult, parsePaginationInput } from "@/lib/pagination";
import { getAppUrlFromEnv, sanitizePublicUrl } from "@/lib/app-url";
import type { Prisma } from "@prisma/client";
import { assertPublicCatalogueRevision } from "@/lib/invitation/catalogue-revision";

/** Guard against legacy/dev-seeded `shareUrl` values that point at localhost. */
function sanitizeOrderShareUrl<T extends { shareUrl?: string | null }>(order: T): T {
  if (!order.shareUrl) return order;
  return { ...order, shareUrl: sanitizePublicUrl(order.shareUrl, getAppUrlFromEnv()) };
}

function catalogVirtualSlug(id: string): string | null {
  return id.startsWith("catalog:") ? id.slice("catalog:".length) : null;
}

export class InvitationAdminService {
  async getInvitationAnalytics() {
    const [
      totalOrders,
      paidOrders,
      pendingProduction,
      revenueAgg,
      ordersByPackage,
      ordersByStatus,
      templateCounts,
      paymentStats,
      addonUsage,
    ] = await Promise.all([
      prisma.invitationOrder.count({ where: { archivedAt: null } }),
      prisma.invitationOrder.count({
        where: { status: { in: ["PAID", "IN_PRODUCTION", "PUBLISHED", "APPROVED"] }, archivedAt: null },
      }),
      prisma.invitationOrder.count({
        where: {
          productionStatus: { in: ["ASSIGNED", "DESIGNING", "REVISION", "AWAITING_APPROVAL"] },
          archivedAt: null,
        },
      }),
      prisma.invitationOrder.aggregate({
        where: { status: { not: "DRAFT" }, archivedAt: null },
        _sum: { totalAmountGhs: true },
        _avg: { totalAmountGhs: true },
      }),
      prisma.invitationOrder.groupBy({
        by: ["packageSlug"],
        where: { archivedAt: null },
        _count: { id: true },
        _sum: { totalAmountGhs: true },
        orderBy: { _count: { id: "desc" } },
      }),
      prisma.invitationOrder.groupBy({
        by: ["status"],
        where: { archivedAt: null },
        _count: { id: true },
      }),
      prisma.invitationOrder.groupBy({
        by: ["templateSlug"],
        where: { archivedAt: null },
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
        take: 10,
      }),
      prisma.payment.groupBy({
        by: ["status"],
        where: { purpose: "INVITATION_ORDER" },
        _count: { id: true },
      }),
      prisma.invitationOrder.findMany({
        where: { archivedAt: null },
        select: { addonSlugs: true, totalAmountGhs: true },
      }),
    ]);

    const addonMap: Record<string, { count: number; revenue: number }> = {};
    for (const o of addonUsage) {
      const slugs = (o.addonSlugs as string[] | null) ?? [];
      if (slugs.length === 0) continue;
      for (const slug of slugs) {
        if (!addonMap[slug]) addonMap[slug] = { count: 0, revenue: 0 };
        addonMap[slug].count += 1;
      }
    }

    const successfulPayments = paymentStats.find((p) => p.status === "SUCCESSFUL")?._count.id ?? 0;
    const totalPayments = paymentStats.reduce((s, p) => s + p._count.id, 0);
    const paymentSuccessRate = totalPayments > 0 ? Math.round((successfulPayments / totalPayments) * 100) : 0;

    const funnel = {
      draft: ordersByStatus.find((s) => s.status === "DRAFT")?._count.id ?? 0,
      pendingPayment: ordersByStatus.find((s) => s.status === "PENDING_PAYMENT")?._count.id ?? 0,
      paid: paidOrders,
      published: ordersByStatus.find((s) => s.status === "PUBLISHED")?._count.id ?? 0,
    };

    const bestPackage = ordersByPackage[0];

    const { invitationAnalyticsService } = await import("@/services/invitation-os/invitation-analytics.service");
    const godTier = await invitationAnalyticsService.getAdminGodTierAnalytics();

    return {
      totalOrders,
      paidOrders,
      pendingProduction,
      totalRevenue: Number(revenueAgg._sum.totalAmountGhs ?? 0),
      averageOrderValue: Number(revenueAgg._avg.totalAmountGhs ?? 0),
      paymentSuccessRate,
      godTier,
      bestPackage: bestPackage
        ? { slug: bestPackage.packageSlug, count: bestPackage._count.id, revenue: Number(bestPackage._sum.totalAmountGhs ?? 0) }
        : null,
      packageBreakdown: ordersByPackage.map((p) => ({
        slug: p.packageSlug,
        count: p._count.id,
        revenue: Number(p._sum.totalAmountGhs ?? 0),
      })),
      topTemplates: templateCounts.map((t) => ({ slug: t.templateSlug, orders: t._count.id })),
      addonPerformance: Object.entries(addonMap)
        .map(([slug, data]) => ({ slug, ...data }))
        .sort((a, b) => b.count - a.count),
      conversionFunnel: funnel,
    };
  }

  async listOrders(filters?: {
    status?: string;
    productionStatus?: string;
    search?: string;
    includeArchived?: boolean;
    page?: number;
    limit?: number;
  }) {
    const { page, limit, skip } = parsePaginationInput(filters, { limit: 20 });
    const where: Prisma.InvitationOrderWhereInput = {};

    if (!filters?.includeArchived) where.archivedAt = null;
    if (filters?.status) where.status = filters.status as never;
    if (filters?.productionStatus) where.productionStatus = filters.productionStatus as never;
    if (filters?.search) {
      where.OR = [
        { eventTitle: { contains: filters.search } },
        { hostName: { contains: filters.search } },
        { contactEmail: { contains: filters.search } },
        { user: { name: { contains: filters.search } } },
        { user: { email: { contains: filters.search } } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.invitationOrder.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          package: true,
          template: true,
          payment: true,
          assignedDesigner: { select: { id: true, name: true, email: true } },
          revisions: { orderBy: { revisionNumber: "desc" }, take: 3 },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.invitationOrder.count({ where }),
    ]);

    return paginatedResult(orders.map(sanitizeOrderShareUrl), total, page, limit);
  }

  async updateOrder(
    orderId: string,
    adminUserId: string,
    data: {
      status?: string;
      productionStatus?: string;
      assignedDesignerId?: string | null;
      adminNotes?: string;
      missingInfoRequest?: string;
      revisionsUsed?: number;
      archive?: boolean;
    }
  ) {
    const update: Prisma.InvitationOrderUpdateInput = {};

    if (data.status) update.status = data.status as never;
    if (data.productionStatus) update.productionStatus = data.productionStatus as never;
    if (data.assignedDesignerId !== undefined) {
      update.assignedDesigner = data.assignedDesignerId
        ? { connect: { id: data.assignedDesignerId } }
        : { disconnect: true };
    }
    if (data.adminNotes !== undefined) update.adminNotes = data.adminNotes;
    if (data.missingInfoRequest !== undefined) {
      update.missingInfoRequest = data.missingInfoRequest;
      if (data.missingInfoRequest) update.productionStatus = "AWAITING_CUSTOMER_INFO";
    }
    if (data.revisionsUsed !== undefined) update.revisionsUsed = data.revisionsUsed;
    if (data.archive) {
      update.archivedAt = new Date();
      update.status = "ARCHIVED";
    }

    const order = await prisma.invitationOrder.update({
      where: { id: orderId },
      data: update,
      include: {
        user: { select: { name: true, email: true } },
        package: true,
        payment: true,
        assignedDesigner: { select: { name: true } },
      },
    });

    await createAuditLog({
      userId: adminUserId,
      action: "UPDATE",
      entity: "invitation_order",
      entityId: orderId,
      details: data,
    });

    return sanitizeOrderShareUrl(order);
  }

  async markDelivered(orderId: string, adminUserId: string) {
    return this.updateOrder(orderId, adminUserId, {
      productionStatus: "DELIVERED",
      status: "PUBLISHED",
    });
  }

  async getDesigners() {
    return prisma.user.findMany({
      where: {
        OR: [
          { role: { in: ["ADMIN", "SUPER_ADMIN"] } },
          { designerProfile: { isNot: null } },
        ],
        status: "ACTIVE",
      },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    });
  }

  async listCatalogTemplates(page = 1, limit = 20) {
    const { CATALOG_TEMPLATES } = await import("@/lib/invitation-mvp/catalogue");
    const dbRows = await prisma.invitationCatalogTemplate.findMany();
    const dbBySlug = new Map(dbRows.map((row) => [row.slug, row]));
    const merged = CATALOG_TEMPLATES.map((template, index) => {
      const row = dbBySlug.get(template.slug);
      if (row) return row;
      return {
        id: `catalog:${template.slug}`,
        slug: template.slug,
        name: template.name,
        description: template.description,
        category: template.category,
        style: template.style,
        layoutSlug: template.layoutSlug,
        previewGradient: template.previewGradient,
        previewImageUrl: null,
        previewVideoUrl: null,
        backgroundImageUrl: null,
        backgroundVideoUrl: null,
        motionReferenceUrl: null,
        inspirationMediaUrl: null,
        defaultGalleryUrls: null,
        eventTypes: null,
        packageSlugs: null,
        priceGhs: null,
        languages: null,
        isPremium: template.isPremium,
        isFeatured: false,
        isActive: template.listed !== false,
        sortOrder: index,
        createdAt: new Date(0),
        updatedAt: new Date(0),
      };
    });
    for (const row of dbRows) {
      if (!merged.some((item) => item.slug === row.slug)) merged.push(row);
    }
    merged.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    const total = merged.length;
    const skip = (page - 1) * limit;
    return paginatedResult(merged.slice(skip, skip + limit), total, page, limit);
  }

  async setCatalogVisibility(slug: string, visible: boolean, adminUserId: string, humanReviewConfirmed = false) {
    const { getCatalogTemplate, CATALOG_TEMPLATES } = await import("@/lib/invitation-mvp/catalogue");
    const catalog = getCatalogTemplate(slug);
    const existing = await prisma.invitationCatalogTemplate.findUnique({ where: { slug } });
    if (visible) {
      const approval = assertPublicCatalogueRevision(
        slug,
        {
          slug,
          layoutSlug: existing?.layoutSlug,
          previewImageUrl: existing?.previewImageUrl,
          previewVideoUrl: existing?.previewVideoUrl,
          backgroundImageUrl: existing?.backgroundImageUrl,
          motionReferenceUrl: existing?.motionReferenceUrl,
          motionProfileId: existing?.motionProfileId,
          defaultMusicTrackId: existing?.defaultMusicTrackId,
        },
        humanReviewConfirmed
      );
      if (!approval.retained) {
        await createAuditLog({
          userId: adminUserId,
          action: "UPDATE",
          entity: "invitation_catalogue_revision_approval",
          entityId: slug,
          details: { slug, fingerprint: approval.fingerprint },
        });
      }
    }
    if (!catalog && !existing) {
      throw new Error("Unknown catalogue template");
    }
    const template = existing
      ? await prisma.invitationCatalogTemplate.update({
          where: { slug },
          data: { isActive: visible, ...(visible ? {} : { isFeatured: false }) },
        })
      : await prisma.invitationCatalogTemplate.create({
          data: {
            slug,
            name: catalog?.name ?? slug,
            description: catalog?.description,
            category: catalog?.category ?? "Wedding",
            style: catalog?.style ?? "Luxury",
            layoutSlug: catalog?.layoutSlug ?? slug,
            previewGradient: catalog?.previewGradient,
            isPremium: catalog?.isPremium ?? false,
            isActive: visible,
            sortOrder: Math.max(
              0,
              CATALOG_TEMPLATES.findIndex((item) => item.slug === slug)
            ),
          },
        });
    await createAuditLog({
      userId: adminUserId,
      action: "UPDATE",
      entity: "invitation_catalog_template",
      entityId: template.id,
      details: { action: visible ? "show-in-catalogue" : "hide-from-catalogue", slug },
    });
    return template;
  }

  async upsertCatalogTemplate(data: {
    id?: string;
    slug: string;
    name: string;
    description?: string;
    category: string;
    style: string;
    layoutSlug: string;
    previewGradient?: string;
    previewImageUrl?: string;
    previewVideoUrl?: string;
    backgroundImageUrl?: string;
    backgroundVideoUrl?: string;
    motionReferenceUrl?: string;
    inspirationMediaUrl?: string;
    defaultGalleryUrls?: string[];
    eventTypes?: string[];
    packageSlugs?: string[];
    priceGhs?: number;
    languages?: string[];
    isPremium?: boolean;
    isFeatured?: boolean;
    isActive?: boolean;
    sortOrder?: number;
    humanReviewConfirmed?: boolean;
  }) {
    const { humanReviewConfirmed = false, ...fields } = data;
    const existing = fields.id
      ? await prisma.invitationCatalogTemplate.findUnique({ where: { id: fields.id } })
      : await prisma.invitationCatalogTemplate.findUnique({ where: { slug: fields.slug } });
    const willBePublic = fields.isActive === true || (fields.isActive !== false && (existing ? existing.isActive : true));
    if (willBePublic) {
      const pick = (next: string | null | undefined, previous: string | null | undefined) =>
        next === undefined ? previous : next;
      const approval = assertPublicCatalogueRevision(
        fields.slug,
        {
          slug: fields.slug,
          layoutSlug: pick(fields.layoutSlug, existing?.layoutSlug),
          previewImageUrl: pick(fields.previewImageUrl, existing?.previewImageUrl),
          previewVideoUrl: pick(fields.previewVideoUrl, existing?.previewVideoUrl),
          backgroundImageUrl: pick(fields.backgroundImageUrl, existing?.backgroundImageUrl),
          motionReferenceUrl: pick(fields.motionReferenceUrl, existing?.motionReferenceUrl),
          motionProfileId: existing?.motionProfileId,
          defaultMusicTrackId: existing?.defaultMusicTrackId,
        },
        humanReviewConfirmed
      );
      if (!approval.retained) {
        await createAuditLog({
          userId: undefined,
          action: "UPDATE",
          entity: "invitation_catalogue_revision_approval",
          entityId: fields.slug,
          details: { slug: fields.slug, fingerprint: approval.fingerprint },
        });
      }
    }
    const payload = {
      name: fields.name,
      description: fields.description,
      category: fields.category,
      style: fields.style,
      layoutSlug: fields.layoutSlug,
      previewGradient: fields.previewGradient,
      previewImageUrl: fields.previewImageUrl,
      previewVideoUrl: fields.previewVideoUrl,
      backgroundImageUrl: fields.backgroundImageUrl,
      backgroundVideoUrl: fields.backgroundVideoUrl,
      motionReferenceUrl: fields.motionReferenceUrl,
      inspirationMediaUrl: fields.inspirationMediaUrl,
      defaultGalleryUrls: fields.defaultGalleryUrls,
      eventTypes: fields.eventTypes,
      packageSlugs: fields.packageSlugs,
      priceGhs: fields.priceGhs,
      languages: fields.languages,
      isPremium: fields.isPremium,
      isFeatured: fields.isFeatured,
      isActive: fields.isActive,
      sortOrder: fields.sortOrder,
    };

    if (fields.id) {
      return prisma.invitationCatalogTemplate.update({ where: { id: fields.id }, data: payload });
    }
    return prisma.invitationCatalogTemplate.upsert({
      where: { slug: fields.slug },
      update: payload,
      create: { slug: fields.slug, ...payload },
    });
  }

  async deleteCatalogTemplate(id: string) {
    if (catalogVirtualSlug(id)) {
      throw new Error("Hide this catalogue SKU with Public/Hidden instead of deleting the admin row.");
    }
    return prisma.invitationCatalogTemplate.update({
      where: { id },
      data: { isActive: false },
    });
  }

  /** Soft-archive (isActive=false). Does not delete published invitation designConfig. */
  async archiveCatalogTemplate(id: string, adminUserId: string) {
    const virtualSlug = catalogVirtualSlug(id);
    if (virtualSlug) {
      return this.setCatalogVisibility(virtualSlug, false, adminUserId);
    }
    const template = await prisma.invitationCatalogTemplate.update({
      where: { id },
      data: { isActive: false, isFeatured: false },
    });
    await createAuditLog({
      userId: adminUserId,
      action: "UPDATE",
      entity: "invitation_catalog_template",
      entityId: id,
      details: { action: "archive", slug: template.slug },
    });
    return template;
  }

  async restoreCatalogTemplate(id: string, adminUserId: string, humanReviewConfirmed = false) {
    const virtualSlug = catalogVirtualSlug(id);
    const existing = virtualSlug
      ? null
      : await prisma.invitationCatalogTemplate.findUnique({ where: { id } });
    const slug = virtualSlug ?? existing?.slug;
    if (!slug) throw new Error("Template not found");
    const approval = assertPublicCatalogueRevision(
      slug,
      {
        slug,
        layoutSlug: existing?.layoutSlug,
        previewImageUrl: existing?.previewImageUrl,
        previewVideoUrl: existing?.previewVideoUrl,
        backgroundImageUrl: existing?.backgroundImageUrl,
        motionReferenceUrl: existing?.motionReferenceUrl,
        motionProfileId: existing?.motionProfileId,
        defaultMusicTrackId: existing?.defaultMusicTrackId,
      },
      humanReviewConfirmed
    );
    if (!approval.retained) {
      await createAuditLog({
        userId: adminUserId,
        action: "UPDATE",
        entity: "invitation_catalogue_revision_approval",
        entityId: slug,
        details: { slug, fingerprint: approval.fingerprint },
      });
    }
    if (virtualSlug) {
      return this.setCatalogVisibility(virtualSlug, true, adminUserId);
    }
    const template = await prisma.invitationCatalogTemplate.update({
      where: { id },
      data: { isActive: true },
    });
    await createAuditLog({
      userId: adminUserId,
      action: "UPDATE",
      entity: "invitation_catalog_template",
      entityId: id,
      details: { action: "restore", slug: template.slug },
    });
    return template;
  }

  async duplicateCatalogTemplate(id: string, adminUserId: string) {
    if (catalogVirtualSlug(id)) {
      throw new Error("This catalogue SKU is code-defined. Hide or reveal it instead of duplicating the admin row.");
    }
    const source = await prisma.invitationCatalogTemplate.findUnique({ where: { id } });
    if (!source) throw new Error("Template not found");
    const baseSlug = `${source.slug}-copy`;
    let slug = baseSlug;
    let n = 2;
    while (await prisma.invitationCatalogTemplate.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${n++}`;
    }
    const created = await prisma.invitationCatalogTemplate.create({
      data: {
        slug,
        name: `${source.name} (Copy)`,
        description: source.description,
        category: source.category,
        style: source.style,
        layoutSlug: source.layoutSlug,
        eventTypes: source.eventTypes ?? undefined,
        packageSlugs: source.packageSlugs ?? undefined,
        previewGradient: source.previewGradient,
        previewImageUrl: source.previewImageUrl,
        previewVideoUrl: source.previewVideoUrl,
        backgroundImageUrl: source.backgroundImageUrl,
        backgroundVideoUrl: source.backgroundVideoUrl,
        motionReferenceUrl: source.motionReferenceUrl,
        inspirationMediaUrl: source.inspirationMediaUrl,
        defaultGalleryUrls: source.defaultGalleryUrls ?? undefined,
        priceGhs: source.priceGhs,
        languages: source.languages ?? undefined,
        isPremium: source.isPremium,
        isFeatured: false,
        isActive: false,
        sortOrder: source.sortOrder + 1,
        tier: source.tier,
        tags: source.tags ?? undefined,
        colorFamily: source.colorFamily,
        hasParallax: source.hasParallax,
        blueprintId: source.blueprintId,
        themeId: source.themeId,
        motifPackId: source.motifPackId,
        motionProfileId: source.motionProfileId,
        performanceClass: source.performanceClass,
      },
    });
    await createAuditLog({
      userId: adminUserId,
      action: "CREATE",
      entity: "invitation_catalog_template",
      entityId: created.id,
      details: { action: "duplicate", sourceId: id, sourceSlug: source.slug, slug },
    });
    return created;
  }

  async hardDeleteCatalogTemplate(id: string, adminUserId: string) {
    if (catalogVirtualSlug(id)) {
      throw new Error("This catalogue SKU is code-defined. Hide it from the public catalogue instead of deleting it.");
    }
    const existing = await prisma.invitationCatalogTemplate.findUnique({ where: { id } });
    if (!existing) throw new Error("Template not found");
    const orderCount = await prisma.invitationOrder.count({ where: { templateSlug: existing.slug } });
    if (orderCount > 0) {
      throw new Error(`Cannot delete: ${orderCount} order(s) reference this template. Archive instead.`);
    }
    await prisma.invitationCatalogTemplate.delete({ where: { id } });
    await createAuditLog({
      userId: adminUserId,
      action: "DELETE",
      entity: "invitation_catalog_template",
      entityId: id,
      details: { action: "hard-delete", slug: existing.slug },
    });
    return { ok: true as const, slug: existing.slug };
  }

  async listReviews(status?: string, page = 1, limit = 20) {
    const where = status ? { status: status as never } : undefined;
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      prisma.invitationReview.findMany({
        where,
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
        skip,
        take: limit,
      }),
      prisma.invitationReview.count({ where }),
    ]);
    return paginatedResult(items, total, page, limit);
  }

  async updateReview(
    id: string,
    data: { status?: string; isVerified?: boolean; isFeatured?: boolean; isActive?: boolean }
  ) {
    return prisma.invitationReview.update({
      where: { id },
      data: {
        status: data.status as never,
        isVerified: data.isVerified,
        isFeatured: data.isFeatured,
        isActive: data.isActive,
      },
    });
  }

  async listRevisions(orderId?: string, page = 1, limit = 20) {
    const where = orderId ? { invitationOrderId: orderId } : undefined;
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      prisma.invitationRevision.findMany({
        where,
        include: {
          invitationOrder: {
            select: {
              id: true,
              eventTitle: true,
              packageSlug: true,
              revisionsUsed: true,
              package: { select: { revisions: true, name: true } },
              user: { select: { name: true, email: true } },
            },
          },
        },
        orderBy: { requestedAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.invitationRevision.count({ where }),
    ]);
    return paginatedResult(items, total, page, limit);
  }

  async createRevision(data: {
    invitationOrderId: string;
    notes?: string;
    isExtraPaid?: boolean;
    amountGhs?: number;
  }) {
    const order = await prisma.invitationOrder.findUnique({
      where: { id: data.invitationOrderId },
      include: { package: true },
    });
    if (!order) throw new Error("Order not found");

    const nextNum = order.revisionsUsed + 1;
    const included = order.package.revisions;
    const isExtra = nextNum > included;

    const revision = await prisma.invitationRevision.create({
      data: {
        invitationOrderId: data.invitationOrderId,
        revisionNumber: nextNum,
        notes: data.notes,
        isExtraPaid: isExtra || (data.isExtraPaid ?? false),
        amountGhs: isExtra ? (data.amountGhs ?? 79) : undefined,
        status: "REQUESTED",
      },
    });

    await prisma.invitationOrder.update({
      where: { id: data.invitationOrderId },
      data: {
        revisionsUsed: nextNum,
        productionStatus: "REVISION",
        status: "REVISION_REQUESTED",
      },
    });

    return revision;
  }

  async updateRevision(
    id: string,
    data: { status?: string; adminNotes?: string; completedAt?: Date }
  ) {
    const revision = await prisma.invitationRevision.update({
      where: { id },
      data: {
        status: data.status as never,
        adminNotes: data.adminNotes,
        completedAt: data.completedAt ?? (data.status === "COMPLETED" ? new Date() : undefined),
      },
    });

    if (data.status === "AWAITING_APPROVAL") {
      await prisma.invitationOrder.update({
        where: { id: revision.invitationOrderId },
        data: { productionStatus: "AWAITING_APPROVAL" },
      });
    }
    if (data.status === "COMPLETED") {
      await prisma.invitationOrder.update({
        where: { id: revision.invitationOrderId },
        data: { productionStatus: "APPROVED" },
      });
    }

    return revision;
  }

  async getContactSettings() {
    const keys = ["contact.phone", "contact.email", "contact.hours"];
    const settings = await prisma.adminSetting.findMany({ where: { key: { in: keys } } });
    const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
    return {
      phone: (map["contact.phone"] as { value?: string })?.value ?? "020 961 2770",
      email: (map["contact.email"] as { value?: string })?.value ?? "Celeventic@gmail.com",
      hours: (map["contact.hours"] as { value?: string })?.value ?? "Mon to Sat, 9am to 6pm GMT",
    };
  }

  async saveContactSettings(data: { phone: string; email: string; hours?: string }) {
    for (const [key, value] of Object.entries({
      "contact.phone": data.phone,
      "contact.email": data.email,
      "contact.hours": data.hours ?? "Mon to Sat, 9am to 6pm GMT",
    })) {
      await prisma.adminSetting.upsert({
        where: { key },
        update: { value: { value } },
        create: { key, value: { value }, category: "contact" },
      });
    }
  }

  async getPaymentLogs(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      prisma.paymentLog.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          payment: {
            select: {
              reference: true,
              status: true,
              purpose: true,
              baseAmount: true,
              displayCurrency: true,
              user: { select: { name: true, email: true } },
            },
          },
        },
      }),
      prisma.paymentLog.count(),
    ]);
    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  async exportPaymentsCsv() {
    const payments = await prisma.payment.findMany({
      where: { purpose: "INVITATION_ORDER" },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });

    const header = "Reference,Status,Amount,Currency,Display Currency,Display Amount,User,Email,Created\n";
    const rows = payments
      .map((p) =>
        [
          p.reference,
          p.status,
          p.baseAmount ?? p.amount,
          p.baseCurrency ?? p.currency,
          p.displayCurrency ?? "",
          p.displayAmount ?? "",
          p.user?.name ?? "",
          p.user?.email ?? "",
          p.createdAt.toISOString(),
        ].join(",")
      )
      .join("\n");

    return header + rows;
  }
}

export const invitationAdminService = new InvitationAdminService();
