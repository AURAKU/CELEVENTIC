import { prisma } from "@/lib/prisma";
import { slugify, generateToken } from "@/lib/utils";
import { createAuditLog } from "@/lib/audit";
import { getCatalogTemplate } from "@/lib/invitation-mvp/catalogue";
import { catalogService } from "@/services/commerce/catalog.service";
import { pricingService } from "@/services/commerce/pricing.service";
import { seedCommerceEngine } from "@/services/commerce/commerce-seed.service";
import { invitationLanguageService } from "@/services/i18n/invitation-language.service";
import { languageService } from "@/services/i18n/language.service";
import { emailTemplateService } from "@/services/i18n/email-template.service";
import { invitationBlockService } from "@/services/invitations/invitation-block.service";
import { productionWorkflowService } from "@/services/invitations/production-workflow.service";
import { productionNotificationService } from "@/services/invitations/production-notification.service";
import {
  publishedInvitationSyncService,
  type PublishedSyncScope,
} from "@/services/invitations/published-invitation-sync.service";
import type { InvitationLanguageMode, UserRole } from "@prisma/client";
import { getDefaultDesignConfig, mergeDesignConfig } from "@/lib/invitation-templates";
import { publishedCeremonyStart } from "@/lib/invitation/ceremony-start";
import { buildPublishedDesignConfig } from "@/lib/invitation/published-design";
import { hasFullPackageAccess } from "@/lib/access/package-access";
import { isVideoUrl } from "@/lib/invitation/theme-media-assets";
import {
  extractDesignQrPhotoSources,
  resolveQrCenterMark,
} from "@/lib/qr/qr-center-resolution";
import type { Prisma } from "@prisma/client";
import { getAppUrlFromEnv, sanitizePublicUrl } from "@/lib/app-url";
import { Prisma as PrismaClient } from "@prisma/client";
import { paginatedResult } from "@/lib/pagination";
import type { MusicSelection } from "@/lib/music/music-types";
import { validateMusicSelection } from "@/lib/music/validate-selection";
import { resolveOrderEventType } from "@/lib/invitation/catalog-event-type";

/** Guard against legacy/dev-seeded `shareUrl` values that point at localhost. */
function sanitizeOrderShareUrl<T extends { shareUrl?: string | null }>(order: T): T {
  if (!order.shareUrl) return order;
  return { ...order, shareUrl: sanitizePublicUrl(order.shareUrl, getAppUrlFromEnv()) };
}

/** Uploaded hero / cover photograph for QR insets. Template stock, intro, and gallery dumps are ignored. */
function extractUploadedQrPhoto(
  designConfig: unknown,
  galleryUrls?: unknown
): string | null {
  const photos = extractDesignQrPhotoSources(designConfig);
  const gallery = Array.isArray(galleryUrls) ? (galleryUrls as string[]) : [];
  const mark = resolveQrCenterMark({
    heroImageUrl: photos.heroImageUrl,
    coverImageUrl: gallery[0] ?? null,
  });
  return mark.source === "logo" ? null : mark.url;
}

/** Order fields that change what a guest sees under "event details". */
const DETAIL_FIELDS = [
  "hostName",
  "coupleName1",
  "coupleName2",
  "deceasedName",
  "eventTitle",
  "eventDate",
  "eventTime",
  "venueName",
  "landmark",
  "mapsLink",
  "dressCode",
  "contactPhone",
  "contactEmail",
  "story",
] as const;

/**
 * Narrow a Studio save down to the live records it can actually affect.
 * Autosave fires on a ~2s debounce, so a font tweak must not trigger a full
 * media + block reconciliation.
 */
function resolveSyncScope(data: UpdateOrderDetailsInput): PublishedSyncScope | null {
  const scope: PublishedSyncScope = {};
  if (data.designConfig !== undefined) scope.design = true;
  if (data.galleryUrls !== undefined) scope.media = true;
  if (DETAIL_FIELDS.some((field) => data[field] !== undefined)) scope.details = true;
  return Object.keys(scope).length > 0 ? scope : null;
}

export interface CreateOrderInput {
  userId: string;
  templateSlug: string;
  packageSlug: string;
  eventType?: string;
  /** Studio 2.0: theme chosen in the live preview (registry id) */
  themeId?: string;
  /** Viral-footer attribution. Referring invitation's uniqueLink */
  attributionRef?: string;
}

export interface UpdateOrderDetailsInput {
  /** Healed from template category when mismatched (e.g. funeral stuck on WEDDING). */
  eventType?: string;
  hostName?: string;
  coupleName1?: string;
  coupleName2?: string;
  deceasedName?: string;
  eventTitle?: string;
  eventDate?: string;
  eventTime?: string;
  venueName?: string;
  landmark?: string;
  mapsLink?: string;
  dressCode?: string;
  contactPhone?: string;
  contactEmail?: string;
  story?: string;
  galleryUrls?: string[];
  musicPreference?: string;
  musicSelection?: MusicSelection | null;
  rsvpRequired?: boolean;
  guestCount?: number;
  addonSlugs?: string[];
  languageMode?: InvitationLanguageMode;
  designConfig?: Record<string, unknown>;
  eventTitleFr?: string;
  storyFr?: string;
}

function mapEventType(eventType: string): string {
  const map: Record<string, string> = {
    Engagement: "WEDDING",
    ENGAGEMENT: "WEDDING",
    Church: "CHURCH_PROGRAM",
    Corporate: "CORPORATE_EVENT",
    "Private Event": "PRIVATE_EVENT",
  };
  return map[eventType] ?? eventType;
}

export class InvitationOrderService {
  async ensureCatalogSeeded() {
    const { CATALOG_TEMPLATES } = await import("@/lib/invitation-mvp/catalogue");
    for (const t of CATALOG_TEMPLATES) {
      const studioFields = {
        tier: t.tier ?? null,
        tags: t.tags ? (t.tags as Prisma.InputJsonValue) : PrismaClient.JsonNull,
        colorFamily: t.colorFamily ?? null,
        hasParallax: t.hasParallax ?? false,
        blueprintId: t.blueprintId ?? null,
        themeId: t.themeId ?? null,
        motifPackId: t.motifPackId ?? null,
        motionProfileId: t.motionProfileId ?? null,
        performanceClass: t.performanceClass ?? null,
      };
      await prisma.invitationCatalogTemplate.upsert({
        where: { slug: t.slug },
        update: {
          name: t.name,
          category: t.category,
          style: t.style,
          layoutSlug: t.layoutSlug,
          ...studioFields,
        },
        create: {
          slug: t.slug,
          name: t.name,
          description: t.description,
          category: t.category,
          style: t.style,
          layoutSlug: t.layoutSlug,
          previewGradient: t.previewGradient,
          isPremium: t.isPremium,
          isActive: t.listed !== false,
          sortOrder: CATALOG_TEMPLATES.indexOf(t),
          ...studioFields,
        },
      });
    }
    const activeSlugs = CATALOG_TEMPLATES.map((t) => t.slug);
    await prisma.invitationCatalogTemplate.updateMany({
      where: { slug: { notIn: activeSlugs } },
      data: { isActive: false },
    });
    await seedCommerceEngine();
  }

  async createDraft(input: CreateOrderInput) {
    await this.ensureCatalogSeeded();

    const template = getCatalogTemplate(input.templateSlug);
    const pkg = await catalogService.getPackageBySlug(input.packageSlug);
    if (!template || !pkg) throw new Error("Invalid template or package");
    if (pkg.quoteOnly) {
      throw new Error(
        "Ultimate Experience is quotation-based. Contact Celeventic for a custom event-day quote."
      );
    }
    const packageSlug = pkg.slug;

    // Pass the catalog slug (not layoutSlug) so Studio 2.0 templates resolve
    // their own theme/blueprint instead of the legacy entry sharing the layout.
    let designConfig = getDefaultDesignConfig(template.slug);
    if (input.themeId && designConfig.blueprintId) {
      const { getInvitationTheme } = await import("@/lib/invitation-theme/theme-registry");
      const { applyThemeToDesign } = await import("@/lib/invitation-theme/theme-compat");
      const chosenTheme = getInvitationTheme(input.themeId);
      if (chosenTheme) designConfig = applyThemeToDesign(designConfig, chosenTheme);
    }
    if (input.attributionRef) {
      designConfig = {
        ...designConfig,
        attribution: { ref: input.attributionRef, source: "viral_footer" },
      };
    }

    const workflowType = productionWorkflowService.inferWorkflowType(packageSlug);
    const eventType = mapEventType(
      resolveOrderEventType(template.category, input.eventType)
    );

    return prisma.invitationOrder.create({
      data: {
        userId: input.userId,
        templateSlug: template.slug,
        packageSlug,
        eventType,
        status: "DRAFT",
        productionStatus: "NOT_STARTED",
        workflowType,
        workflowStage: "PACKAGE_SELECTED",
        designConfig: designConfig as unknown as Prisma.InputJsonValue,
        totalAmountGhs: pkg.priceGhs,
        rsvpRequired: true,
      },
      include: { template: true, package: true },
    });
  }

  async updateOrder(
    orderId: string,
    userId: string,
    data: UpdateOrderDetailsInput,
    actorRole?: UserRole | string | null
  ) {
    const order = await this.getOrderForActor(orderId, userId, actorRole);
    const addonSlugs = data.addonSlugs ?? (order.addonSlugs as string[] | null) ?? [];
    const pricing = await pricingService.calculateOrderPricing(
      order.packageSlug,
      addonSlugs,
      (order.displayCurrency as "GHS" | "USD" | "GBP") ?? "GHS"
    );
    const total = pricing.totalGhs;

    if (data.musicSelection !== undefined && data.musicSelection !== null) {
      const musicErr = validateMusicSelection(data.musicSelection);
      if (musicErr) throw new Error(musicErr);
    }

    const musicPreferenceLabel =
      data.musicSelection?.title ??
      data.musicPreference ??
      (data.musicSelection ? "Custom music clip" : undefined);

    const catalogTemplate = getCatalogTemplate(order.templateSlug);
    const healedEventType = mapEventType(
      resolveOrderEventType(
        catalogTemplate?.category,
        data.eventType ?? order.eventType
      )
    );

    const updated = await prisma.invitationOrder.update({
      where: { id: orderId },
      data: {
        eventType: healedEventType,
        hostName: data.hostName,
        coupleName1: data.coupleName1,
        coupleName2: data.coupleName2,
        deceasedName: data.deceasedName,
        eventTitle: data.eventTitle,
        eventDate: data.eventDate ? new Date(data.eventDate) : undefined,
        eventTime: data.eventTime,
        venueName: data.venueName,
        landmark: data.landmark,
        mapsLink: data.mapsLink,
        dressCode: data.dressCode,
        contactPhone: data.contactPhone,
        contactEmail: data.contactEmail,
        story: data.story,
        galleryUrls: data.galleryUrls as unknown as Prisma.InputJsonValue,
        musicPreference: musicPreferenceLabel,
        musicSelection:
          data.musicSelection === undefined
            ? undefined
            : data.musicSelection === null
              ? PrismaClient.JsonNull
              : (data.musicSelection as unknown as Prisma.InputJsonValue),
        rsvpRequired: data.rsvpRequired,
        guestCount: data.guestCount,
        addonSlugs: addonSlugs as unknown as Prisma.InputJsonValue,
        designConfig: data.designConfig as unknown as Prisma.InputJsonValue | undefined,
        totalAmountGhs: total,
        displayAmount: pricing.displayAmount,
        exchangeRate: pricing.exchangeRate,
        languageMode: data.languageMode,
      },
      include: { template: true, package: true },
    });

    const frVersion = await prisma.invitationLanguageVersion.findUnique({
      where: {
        invitationOrderId_languageCode: { invitationOrderId: orderId, languageCode: "fr" },
      },
    });

    await invitationLanguageService.syncVersionsFromOrder({
      id: orderId,
      languageMode: data.languageMode ?? order.languageMode,
      eventTitle: data.eventTitle ?? order.eventTitle,
      story: data.story ?? order.story,
      dressCode: data.dressCode ?? order.dressCode,
      venueName: data.venueName ?? order.venueName,
      landmark: data.landmark ?? order.landmark,
      hostName: data.hostName ?? order.hostName,
      eventTitleFr: data.eventTitleFr ?? frVersion?.eventTitle ?? undefined,
      storyFr: data.storyFr ?? frVersion?.story ?? undefined,
    });

    if (addonSlugs.length > 0) {
      await productionWorkflowService.onAddonsSelected(orderId, addonSlugs);
    }

    if (order.eventId && (data.designConfig !== undefined || data.galleryUrls !== undefined)) {
      const design = data.designConfig !== undefined ? data.designConfig : order.designConfig;
      const gallery = data.galleryUrls !== undefined ? data.galleryUrls : order.galleryUrls;
      const previousPhoto = extractUploadedQrPhoto(order.designConfig, order.galleryUrls);
      const nextPhoto = extractUploadedQrPhoto(design, gallery);
      if (nextPhoto !== previousPhoto) {
        await this.syncIntroImageToEventQr(order.eventId, previousPhoto, nextPhoto);
      }
    }

    const scope = resolveSyncScope(data);
    if (scope) {
      // Section blocks derive their copy from the order, so refresh the
      // untouched ones before the snapshot is pushed to the live invitation.
      if (scope.details || scope.media) {
        await invitationBlockService.refreshDerivedContent(orderId, order, updated);
        scope.blocks = true;
      }
      await publishedInvitationSyncService.syncQuietly(orderId, scope);
    }

    return updated;
  }

  /**
   * Mirror the uploaded invitation hero onto the event QR center while the mark
   * still matches what we last pushed here. A manual upload on Event QR branding
   * always wins and stops future auto-sync from overwriting it.
   */
  private async syncIntroImageToEventQr(
    eventId: string,
    previousUrl: string | null,
    nextUrl: string | null
  ) {
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { qrCenterImageUrl: true, qrLogoSize: true },
    });
    if (!event) return;
    const stillAutoSynced = !event.qrCenterImageUrl || event.qrCenterImageUrl === previousUrl;
    if (!stillAutoSynced) return;

    await prisma.event.update({
      where: { id: eventId },
      data: {
        qrCenterImageUrl: nextUrl,
        qrLogoSize: nextUrl ? (event.qrLogoSize ?? "bold") : null,
      },
    });
  }

  async getOrderForUser(orderId: string, userId: string) {
    const order = await prisma.invitationOrder.findFirst({
      where: { id: orderId, userId },
      include: { template: true, package: true, payment: true, languageVersions: true },
    });
    if (!order) throw new Error("Order not found");
    return sanitizeOrderShareUrl(order);
  }

  /**
   * Owner-or-admin load. Platform admins support hosts directly inside Studio.
   * including on already-published invitations, so they must be able to reach
   * an order they do not own. Everyone else stays scoped to their own orders.
   */
  async getOrderForActor(
    orderId: string,
    actorUserId: string,
    actorRole?: UserRole | string | null
  ) {
    if (!hasFullPackageAccess(actorRole)) {
      return this.getOrderForUser(orderId, actorUserId);
    }
    const order = await prisma.invitationOrder.findUnique({
      where: { id: orderId },
      include: { template: true, package: true, payment: true, languageVersions: true },
    });
    if (!order) throw new Error("Order not found");
    return sanitizeOrderShareUrl(order);
  }

  async listUserOrders(userId: string, page = 1, limit = 10) {
    const skip = (page - 1) * limit;
    const where = { userId };

    const [orders, total] = await Promise.all([
      prisma.invitationOrder.findMany({
        where,
        include: { template: true, package: true, payment: true },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.invitationOrder.count({ where }),
    ]);

    return paginatedResult(orders.map(sanitizeOrderShareUrl), total, page, limit);
  }

  async listAllOrders() {
    const orders = await prisma.invitationOrder.findMany({
      include: { template: true, package: true, payment: true, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });
    return orders.map(sanitizeOrderShareUrl);
  }

  async setStatus(orderId: string, status: Prisma.InvitationOrderUpdateInput["status"]) {
    return prisma.invitationOrder.update({
      where: { id: orderId },
      data: { status: status as never },
    });
  }

  async publishFromPayment(orderId: string) {
    const order = await prisma.invitationOrder.findUnique({
      where: { id: orderId },
      include: { template: true, package: true, user: true },
    });
    if (!order) throw new Error("Order not found");

    if (order.invitationId && order.shareUrl) {
      const invitation = await prisma.invitation.findUnique({ where: { id: order.invitationId } });
      const event = order.eventId
        ? await prisma.event.findUnique({ where: { id: order.eventId } })
        : null;
      if (invitation) {
        return { order, invitation, event, shareUrl: sanitizePublicUrl(order.shareUrl, getAppUrlFromEnv()) };
      }
    }

    const designConfig = buildPublishedDesignConfig(order);
    const gallery = (order.galleryUrls as string[] | null) ?? [];
    const qrPhotoUrl = extractUploadedQrPhoto(designConfig, gallery);

    const hostName =
      order.coupleName1 && order.coupleName2
        ? `${order.coupleName1} & ${order.coupleName2}`
        : order.hostName ?? order.user.name;

    const title =
      order.eventTitle ??
      (order.eventType === "FUNERAL" && order.deceasedName
        ? `In Loving Memory of ${order.deceasedName}`
        : `Celebration of ${hostName}`);

    const eventSlug = `${slugify(title) || "event"}-${generateToken(6)}`;
    const appUrl = getAppUrlFromEnv();

    const event = await prisma.event.create({
      data: {
        slug: eventSlug,
        title,
        eventType: mapEventType(order.eventType) as never,
        hostName,
        description: order.story,
        startDate: publishedCeremonyStart(order.eventDate, order.eventTime) ?? new Date(),
        venueName: order.venueName,
        landmark: order.landmark,
        mapsLink: order.mapsLink,
        dressCode: order.dressCode,
        contactPhone: order.contactPhone,
        coverImageUrl: gallery[0] ?? null,
        // Mirror uploaded hero / first couple photograph onto the QR inset.
        // Template stock stays off this field so the official Celeventic logo
        // remains the default (see qrBrandingService.resolveCenterMark).
        qrCenterImageUrl: qrPhotoUrl,
        qrLogoSize: qrPhotoUrl ? "bold" : null,
        status: "PUBLISHED",
        organizerId: order.userId,
      },
    });

    if (gallery.length > 0) {
      await prisma.eventMedia.createMany({
        data: gallery.map((url, i) => ({
          eventId: event.id,
          url,
          type: isVideoUrl(url) ? "video" : "image",
          sortOrder: i,
        })),
      });
    }

    const uniqueLink = generateToken(32);
    const invitation = await prisma.invitation.create({
      data: {
        eventId: event.id,
        name: title,
        slug: `${slugify(title)}-${generateToken(6)}`,
        message: order.story,
        designConfig: designConfig as unknown as Prisma.InputJsonValue,
        uniqueLink,
        status: "ACTIVE",
      },
    });

    await invitationBlockService.ensureBlocksForOrder(orderId);
    await invitationBlockService.copyBlocksToInvitation(orderId, invitation.id);

    await invitationLanguageService.syncVersionsFromOrder({
      id: orderId,
      languageMode: order.languageMode,
      eventTitle: order.eventTitle,
      story: order.story,
      dressCode: order.dressCode,
      venueName: order.venueName,
      landmark: order.landmark,
      hostName: order.hostName,
    });

    const shareUrl = `${appUrl}/invite/${uniqueLink}`;
    const pkgDef = await catalogService.getPackageBySlug(order.packageSlug);
    const needsProduction = pkgDef?.designerAssist ?? false;

    const updated = await prisma.invitationOrder.update({
      where: { id: orderId },
      data: {
        invitationId: invitation.id,
        eventId: event.id,
        shareUrl,
        status: needsProduction ? "IN_PRODUCTION" : "PUBLISHED",
        productionStatus: needsProduction ? "ASSIGNED" : "DELIVERED",
        workflowStage: needsProduction ? "PRODUCTION_STARTED" : "PUBLISHED",
      },
    });

    if (!needsProduction) {
      await productionNotificationService.notify(order.userId, "INVITATION_PUBLISHED", {
        orderId,
        link: shareUrl,
      });
    } else {
      await productionNotificationService.notify(order.userId, "PAYMENT_SUCCESSFUL", { orderId });
      await productionNotificationService.notify(order.userId, "ORDER_RECEIVED", { orderId });
    }

    const userLocale = (await languageService.getUserPreference(order.userId)) ?? "en";
    if (order.user.email) {
      await emailTemplateService.sendLocalized("invitation_ready", order.user.email, userLocale, {
        name: order.user.name,
        url: shareUrl,
      });
    }

    try {
      const { unlockPaidInvitationPackage } = await import(
        "@/services/packages/unlock-paid-package.service"
      );
      await unlockPaidInvitationPackage(orderId);
    } catch (error) {
      console.warn("[invitation-order] package unlock after publish", error);
    }

    return { order: updated, invitation, event, shareUrl };
  }

  /**
   * Permanently remove an Invitation Store order.
   * Detaches payment records for audit, removes Studio media rows, and deletes
   * the linked published invitation + its guests so the store card is gone.
   */
  async hardDeleteOrder(orderId: string, adminUserId: string) {
    const order = await prisma.invitationOrder.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        invitationId: true,
        eventId: true,
        eventTitle: true,
        templateSlug: true,
        status: true,
        shareUrl: true,
        userId: true,
      },
    });
    if (!order) throw new Error("Order not found");

    await prisma.$transaction(
      async (tx) => {
        await tx.payment.updateMany({
          where: { invitationOrderId: orderId },
          data: { invitationOrderId: null },
        });

        await tx.invitationMedia.deleteMany({ where: { invitationOrderId: orderId } });

        if (order.invitationId) {
          await tx.guest.deleteMany({ where: { invitationId: order.invitationId } });
          const invitation = await tx.invitation.findUnique({
            where: { id: order.invitationId },
            select: { id: true },
          });
          if (invitation) {
            await tx.invitation.delete({ where: { id: invitation.id } });
          }
        }

        await tx.invitationOrder.delete({ where: { id: orderId } });
      },
      { timeout: 20_000, maxWait: 10_000 }
    );

    await createAuditLog({
      userId: adminUserId,
      action: "DELETE",
      entity: "invitation_order",
      entityId: orderId,
      details: {
        kind: "invitation_order_hard_delete",
        eventId: order.eventId,
        invitationId: order.invitationId,
        eventTitle: order.eventTitle,
        templateSlug: order.templateSlug,
        status: order.status,
        shareUrl: order.shareUrl,
        ownerUserId: order.userId,
      },
    });

    return { deleted: true as const, orderId };
  }
}

export const invitationOrderService = new InvitationOrderService();
