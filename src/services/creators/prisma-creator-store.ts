import { prisma } from "@/lib/prisma";
import { notificationService } from "@/services/notifications/notification.service";
import { createAuditLog } from "@/lib/audit";
import { isCatalogueVisible, mapLegacyApproval } from "@/lib/creators/lifecycle";
import { resolveLicenseType } from "@/lib/creators/licenses";
import type { CommissionAgreementSnapshot } from "@/lib/creators/commission";
import { CREATOR_EARNINGS_WALLET_KIND } from "@/lib/creators/revenue-ownership";
import type { CreatorPayoutEligibility } from "@/lib/creators/payout";
import type {
  CreatorEarningRecord,
  CreatorProfileRecord,
  CreatorStore,
  CreatorTemplateRecord,
  TemplateSaleRecord,
  TemplateVersionRecord,
} from "./types";
import type { TemplateBlock, TemplateCanvas } from "@/types/template-engine";
import type { AuditAction, Prisma } from "@prisma/client";

function ghsToMinor(price: number): number {
  return Math.round(Number(price) * 100);
}

function minorToGhs(minor: number): number {
  return minor / 100;
}

function agreementName(agreement: CommissionAgreementSnapshot): string {
  if (agreement.templateId) return "Template exception";
  if (agreement.productType) return `${agreement.productType} exception`;
  if (agreement.businessCategory) return `Default ${agreement.businessCategory} share`;
  return "Default creator share";
}

interface PolicyNotes {
  creatorUserId?: string | null;
  promotional?: boolean;
  minPriceMinor?: number | null;
  maxPriceMinor?: number | null;
  notes?: string;
}

function parsePolicyNotes(notes: string | null | undefined): PolicyNotes {
  if (!notes) return {};
  try {
    const parsed = JSON.parse(notes) as PolicyNotes;
    if (parsed && typeof parsed === "object") return parsed;
  } catch {
    return { notes };
  }
  return {};
}

function encodePolicyNotes(agreement: CommissionAgreementSnapshot, existingNotes?: string | null): string | null {
  const prior = parsePolicyNotes(existingNotes);
  const payload: PolicyNotes = {};
  if (agreement.creatorUserId) payload.creatorUserId = agreement.creatorUserId;
  if (agreement.promotional) payload.promotional = true;
  if (agreement.minPriceMinor != null) payload.minPriceMinor = agreement.minPriceMinor;
  if (agreement.maxPriceMinor != null) payload.maxPriceMinor = agreement.maxPriceMinor;
  const human = prior.notes && !prior.notes.startsWith("{") ? prior.notes : undefined;
  if (human) payload.notes = human;
  if (!Object.keys(payload).length) return existingNotes ?? null;
  return JSON.stringify(payload);
}

function toAgreementSnapshot(row: {
  id: string;
  creatorShareBps: number;
  platformShareBps: number;
  holdDays: number;
  isActive: boolean;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  templateId: string | null;
  productType: string | null;
  businessCategory?: string | null;
  proposedForFounderReview: boolean;
  notes?: string | null;
}): CommissionAgreementSnapshot {
  const extras = parsePolicyNotes(row.notes);
  return {
    id: row.id,
    creatorShareBps: row.creatorShareBps,
    platformShareBps: row.platformShareBps,
    holdDays: row.holdDays,
    isActive: row.isActive,
    effectiveFrom: row.effectiveFrom,
    effectiveTo: row.effectiveTo,
    templateId: row.templateId,
    productType: row.productType,
    businessCategory: row.businessCategory ?? null,
    creatorUserId: extras.creatorUserId ?? null,
    promotional: Boolean(extras.promotional),
    minPriceMinor: extras.minPriceMinor ?? null,
    maxPriceMinor: extras.maxPriceMinor ?? null,
    proposedForFounderReview: row.proposedForFounderReview,
  };
}

function toProfile(row: {
  id: string;
  userId: string;
  displayName: string;
  bio: string | null;
  username: string | null;
  countryCode: string | null;
  termsAcceptedAt: Date | null;
  termsVersion: string | null;
  celeYouUsername: string | null;
  payoutEligibility: string;
  isVerified: boolean;
  isPublic: boolean;
  totalSales: number;
  createdAt: Date;
}): CreatorProfileRecord {
  return {
    id: row.id,
    userId: row.userId,
    displayName: row.displayName,
    bio: row.bio,
    username: row.username ?? row.id.slice(0, 8),
    countryCode: row.countryCode,
    termsAcceptedAt: row.termsAcceptedAt,
    termsVersion: row.termsVersion,
    celeYouUsername: row.celeYouUsername,
    payoutEligibility: row.payoutEligibility as CreatorPayoutEligibility,
    isVerified: row.isVerified,
    isPublic: row.isPublic,
    totalSales: row.totalSales,
    createdAt: row.createdAt,
  };
}

function toTemplate(row: {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  productType: string;
  category: string;
  style: string;
  canvas: unknown;
  blocks: unknown;
  isPremium: boolean;
  price: number;
  isFeatured: boolean;
  isActive: boolean;
  approvalStatus: string;
  lifecycleStatus: string;
  licenseType: string;
  originOfficial: boolean;
  rightsConfirmedAt: Date | null;
  reviewNotes: string | null;
  currentVersion: number;
  publishedVersionId: string | null;
  createdById: string;
  designerId: string | null;
  thumbnailUrl: string | null;
  previewUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  currency?: string;
}): CreatorTemplateRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    productType: row.productType,
    category: row.category,
    style: row.style,
    canvas: row.canvas as TemplateCanvas,
    blocks: row.blocks as TemplateBlock[],
    isPremium: row.isPremium,
    priceMinor: ghsToMinor(Number(row.price)),
    currency: row.currency ?? "GHS",
    licenseType: resolveLicenseType({
      licenseType: row.licenseType,
      isPremium: row.isPremium,
      price: Number(row.price),
    }),
    lifecycleStatus: mapLegacyApproval(row.lifecycleStatus || row.approvalStatus),
    approvalStatus: row.approvalStatus,
    isFeatured: row.isFeatured,
    isActive: row.isActive,
    originOfficial: row.originOfficial,
    rightsConfirmedAt: row.rightsConfirmedAt,
    reviewNotes: row.reviewNotes,
    currentVersion: row.currentVersion,
    publishedVersionId: row.publishedVersionId,
    createdById: row.createdById,
    designerId: row.designerId,
    thumbnailUrl: row.thumbnailUrl,
    previewUrl: row.previewUrl,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const prismaCreatorStore: CreatorStore = {
  async findUser(id) {
    const user = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, role: true } });
    return user;
  },
  async findCeleYouUsername(userId) {
    const record = await prisma.celeYouUsernameRecord.findFirst({
      where: { userId, kind: "ACTIVE" },
      select: { normalized: true },
      orderBy: { updatedAt: "desc" },
    });
    return record?.normalized ?? null;
  },
  async getProfileByUserId(userId) {
    const row = await prisma.designerProfile.findUnique({ where: { userId } });
    return row ? toProfile(row) : null;
  },
  async getProfileByUsername(username) {
    const row = await prisma.designerProfile.findUnique({ where: { username } });
    return row ? toProfile(row) : null;
  },
  async usernameTaken(username, exceptUserId) {
    const row = await prisma.designerProfile.findUnique({ where: { username }, select: { userId: true } });
    return Boolean(row && row.userId !== exceptUserId);
  },
  async upsertProfile(profile) {
    const row = await prisma.designerProfile.upsert({
      where: { userId: profile.userId },
      create: {
        id: profile.id,
        userId: profile.userId,
        displayName: profile.displayName,
        bio: profile.bio,
        username: profile.username,
        countryCode: profile.countryCode,
        termsAcceptedAt: profile.termsAcceptedAt,
        termsVersion: profile.termsVersion,
        celeYouUsername: profile.celeYouUsername,
        payoutEligibility: profile.payoutEligibility,
        isPublic: profile.isPublic,
        isVerified: profile.isVerified,
        totalSales: profile.totalSales,
      },
      update: {
        displayName: profile.displayName,
        bio: profile.bio,
        username: profile.username,
        countryCode: profile.countryCode,
        termsAcceptedAt: profile.termsAcceptedAt,
        termsVersion: profile.termsVersion,
        celeYouUsername: profile.celeYouUsername,
        payoutEligibility: profile.payoutEligibility,
        isPublic: profile.isPublic,
        isVerified: profile.isVerified,
        totalSales: profile.totalSales,
      },
    });
    return toProfile(row);
  },
  async getTemplate(id) {
    const row = await prisma.designTemplate.findUnique({ where: { id } });
    return row ? toTemplate(row) : null;
  },
  async listTemplates(filter) {
    const where: Prisma.DesignTemplateWhereInput = {
      ...(filter.createdById ? { createdById: filter.createdById } : {}),
      ...(filter.productType ? { productType: filter.productType as never } : {}),
      ...(filter.category ? { category: filter.category } : {}),
      ...(filter.featured ? { isFeatured: true } : {}),
      ...(filter.search ? { name: { contains: filter.search } } : {}),
      ...(filter.catalogueOnly
        ? {
            isActive: true,
            OR: [
              { lifecycleStatus: "PUBLISHED" },
              { lifecycleStatus: "APPROVED" },
              { approvalStatus: "APPROVED", lifecycleStatus: "DRAFT" },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.designTemplate.findMany({
        where,
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
      prisma.designTemplate.count({ where }),
    ]);
    const items = rows.map(toTemplate).filter((row) =>
      filter.catalogueOnly
        ? isCatalogueVisible(row.lifecycleStatus, row.isActive, row.approvalStatus)
        : true
    );
    return { items, total };
  },
  async saveTemplate(template) {
    const row = await prisma.designTemplate.update({
      where: { id: template.id },
      data: {
        name: template.name,
        description: template.description,
        canvas: template.canvas as unknown as Prisma.InputJsonValue,
        blocks: template.blocks as unknown as Prisma.InputJsonValue,
        isPremium: template.isPremium,
        price: minorToGhs(template.priceMinor),
        currency: template.currency,
        licenseType: template.licenseType,
        lifecycleStatus: template.lifecycleStatus,
        approvalStatus: template.approvalStatus as never,
        isFeatured: template.isFeatured,
        isActive: template.isActive,
        originOfficial: template.originOfficial,
        rightsConfirmedAt: template.rightsConfirmedAt,
        reviewNotes: template.reviewNotes,
        currentVersion: template.currentVersion,
        publishedVersionId: template.publishedVersionId,
        designerId: template.designerId,
      },
    });
    return toTemplate(row);
  },
  async insertVersion(version) {
    const row = await prisma.designTemplateVersion.create({
      data: {
        id: version.id,
        templateId: version.templateId,
        version: version.version,
        canvas: version.canvas as unknown as Prisma.InputJsonValue,
        blocks: version.blocks as unknown as Prisma.InputJsonValue,
        immutable: version.immutable,
        publishedAt: version.publishedAt,
      },
    });
    return {
      id: row.id,
      templateId: row.templateId,
      version: row.version,
      canvas: row.canvas as unknown as TemplateCanvas,
      blocks: row.blocks as unknown as TemplateBlock[],
      immutable: row.immutable,
      publishedAt: row.publishedAt,
    };
  },
  async getVersion(id) {
    const row = await prisma.designTemplateVersion.findUnique({ where: { id } });
    if (!row) return null;
    return {
      id: row.id,
      templateId: row.templateId,
      version: row.version,
      canvas: row.canvas as unknown as TemplateCanvas,
      blocks: row.blocks as unknown as TemplateBlock[],
      immutable: row.immutable,
      publishedAt: row.publishedAt,
    };
  },
  async getPublishedVersion(templateId, version) {
    const row = await prisma.designTemplateVersion.findUnique({
      where: { templateId_version: { templateId, version } },
    });
    if (!row) return null;
    return {
      id: row.id,
      templateId: row.templateId,
      version: row.version,
      canvas: row.canvas as unknown as TemplateCanvas,
      blocks: row.blocks as unknown as TemplateBlock[],
      immutable: row.immutable,
      publishedAt: row.publishedAt,
    };
  },
  async listAgreements() {
    const { mergeWithDefaultAgreements } = await import("@/lib/sellers/policy");
    const rows = await prisma.creatorCommissionAgreement.findMany();
    const mapped = rows.map(toAgreementSnapshot);
    const merged = mergeWithDefaultAgreements(mapped);
    for (const row of merged) {
      if (!rows.some((existing) => existing.id === row.id)) {
        try {
          await prisma.creatorCommissionAgreement.create({
            data: {
              id: row.id,
              name: agreementName(row),
              creatorShareBps: row.creatorShareBps,
              platformShareBps: row.platformShareBps,
              holdDays: row.holdDays,
              isActive: row.isActive,
              proposedForFounderReview: row.proposedForFounderReview,
              effectiveFrom: row.effectiveFrom,
              effectiveTo: row.effectiveTo,
              templateId: row.templateId,
              productType: row.productType,
              businessCategory: row.businessCategory ?? null,
              notes: "Seeded live default. Admin may change rates; historical sales stay snapshotted.",
            },
          });
        } catch {
          // Concurrent seed or pre-migration schema — list still returns in-memory defaults.
        }
      }
    }
    const refreshed = await prisma.creatorCommissionAgreement.findMany();
    return refreshed.map(toAgreementSnapshot);
  },
  async saveAgreement(agreement) {
    const existing = await prisma.creatorCommissionAgreement.findUnique({ where: { id: agreement.id } }).catch(() => null);
    const notes = encodePolicyNotes(agreement, existing?.notes ?? null);
    const row = await prisma.creatorCommissionAgreement.upsert({
      where: { id: agreement.id },
      create: {
        id: agreement.id,
        name: agreementName(agreement),
        creatorShareBps: agreement.creatorShareBps,
        platformShareBps: agreement.platformShareBps,
        holdDays: agreement.holdDays,
        isActive: agreement.isActive,
        proposedForFounderReview: agreement.proposedForFounderReview,
        effectiveFrom: agreement.effectiveFrom,
        effectiveTo: agreement.effectiveTo,
        templateId: agreement.templateId,
        productType: agreement.productType,
        businessCategory: agreement.businessCategory ?? null,
        notes,
      },
      update: {
        creatorShareBps: agreement.creatorShareBps,
        platformShareBps: agreement.platformShareBps,
        holdDays: agreement.holdDays,
        isActive: agreement.isActive,
        proposedForFounderReview: agreement.proposedForFounderReview,
        effectiveFrom: agreement.effectiveFrom,
        effectiveTo: agreement.effectiveTo,
        templateId: agreement.templateId,
        productType: agreement.productType,
        businessCategory: agreement.businessCategory ?? undefined,
        notes,
      },
    });
    return toAgreementSnapshot(row);
  },
  async getSaleByIdempotency(key) {
    const row = await prisma.templateSale.findUnique({ where: { idempotencyKey: key } });
    return row ? toSale(row) : null;
  },
  async getSaleByPaymentId(paymentId) {
    const row = await prisma.templateSale.findUnique({ where: { paymentId } });
    return row ? toSale(row) : null;
  },
  async insertSale(sale) {
    const row = await prisma.templateSale.create({
      data: {
        id: sale.id,
        idempotencyKey: sale.idempotencyKey,
        paymentId: sale.paymentId,
        purchaseId: sale.purchaseId,
        templateId: sale.templateId,
        versionId: sale.versionId,
        buyerUserId: sale.buyerUserId,
        creatorUserId: sale.creatorUserId,
        licenseType: sale.licenseType,
        currency: sale.currency,
        grossMinor: sale.grossMinor,
        netMinor: sale.netMinor,
        processorFeeMinor: sale.processorFeeMinor,
        taxMinor: sale.taxMinor,
        creatorMinor: sale.creatorMinor,
        platformMinor: sale.platformMinor,
        creatorShareBps: sale.creatorShareBps,
        platformShareBps: sale.platformShareBps,
        agreementId: sale.agreementId,
        status: sale.status,
        createdAt: sale.createdAt,
      },
    });
    return toSale(row);
  },
  async updateSale(sale) {
    const row = await prisma.templateSale.update({
      where: { id: sale.id },
      data: { status: sale.status },
    });
    return toSale(row);
  },
  async listSalesForCreator(creatorUserId) {
    const rows = await prisma.templateSale.findMany({
      where: { creatorUserId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return rows.map(toSale);
  },
  async getEarningBySaleId(saleId) {
    const row = await prisma.creatorEarning.findUnique({ where: { saleId } });
    return row ? toEarning(row) : null;
  },
  async insertEarning(earning) {
    const row = await prisma.creatorEarning.create({
      data: {
        id: earning.id,
        saleId: earning.saleId,
        creatorUserId: earning.creatorUserId,
        amountMinor: earning.amountMinor,
        currency: earning.currency,
        status: earning.status,
        availableAt: earning.availableAt,
        reserved: earning.reserved,
        reversedAt: earning.reversedAt,
        walletTransactionId: earning.walletTransactionId,
      },
    });
    return toEarning(row);
  },
  async updateEarning(earning) {
    const row = await prisma.creatorEarning.update({
      where: { id: earning.id },
      data: {
        status: earning.status,
        reserved: earning.reserved,
        reversedAt: earning.reversedAt,
        walletTransactionId: earning.walletTransactionId,
      },
    });
    return toEarning(row);
  },
  async listEarnings(creatorUserId) {
    const rows = await prisma.creatorEarning.findMany({
      where: { creatorUserId },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return rows.map(toEarning);
  },
  async hasPurchase(userId, templateId) {
    const row = await prisma.templatePurchase.findFirst({ where: { userId, templateId } });
    return Boolean(row);
  },
  async insertPurchase(input) {
    const row = await prisma.templatePurchase.create({
      data: {
        id: input.id,
        userId: input.userId,
        templateId: input.templateId,
        amount: minorToGhs(input.amountMinor),
        currency: input.currency,
        versionId: input.versionId,
        licenseType: input.licenseType,
        paymentId: input.paymentId,
      },
    });
    return { id: row.id };
  },
  async creditCreatorWallet(input) {
    if (input.paymentId) {
      const existing = await prisma.walletTransaction.findFirst({
        where: { paymentId: input.paymentId, type: input.type },
      });
      if (existing) return { transactionId: existing.id };
    }
    let wallet = await prisma.wallet.findUnique({ where: { ownerUserId: input.creatorUserId } });
    if (!wallet) {
      wallet = await prisma.wallet.create({
        data: {
          ownerUserId: input.creatorUserId,
          kind: CREATOR_EARNINGS_WALLET_KIND,
          currency: input.currency,
        },
      });
    }
    const amount = minorToGhs(input.amountMinor);
    const [, created] = await prisma.$transaction([
      prisma.wallet.update({
        where: { id: wallet.id },
        data: {
          balance: { increment: amount },
          revenue: input.amountMinor > 0 ? { increment: amount } : undefined,
        },
      }),
      prisma.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: input.type,
          amount,
          currency: input.currency,
          source: "creator_marketplace",
          reference: input.reference,
          paymentId: input.paymentId,
          description: input.description,
          isLocked: true,
          createdBy: input.creatorUserId,
        },
      }),
    ]);
    return { transactionId: created.id };
  },
  async findVerifiedPayment(paymentId) {
    const row = await prisma.payment.findUnique({
      where: { id: paymentId },
      select: { id: true, status: true, amount: true, currency: true, userId: true, metadata: true },
    });
    if (!row) return null;
    return {
      id: row.id,
      status: row.status,
      amountMinor: ghsToMinor(Number(row.amount)),
      currency: row.currency,
      userId: row.userId,
      metadata: (row.metadata as Record<string, unknown> | null) ?? null,
    };
  },
  async notify(userId, input) {
    if (input.dedupeKey) {
      const existing = await prisma.notification.findFirst({
        where: { userId, type: input.type, link: input.link ?? undefined },
        orderBy: { createdAt: "desc" },
      });
      if (existing && existing.message === input.message) return;
    }
    await notificationService.notify(userId, {
      title: input.title,
      message: input.message,
      type: input.type,
      link: input.link,
    });
  },
  async audit(input) {
    await createAuditLog({
      userId: input.userId,
      action: input.action as AuditAction,
      entity: input.entity,
      entityId: input.entityId,
      details: input.details,
    });
  },
};

function toSale(row: {
  id: string;
  idempotencyKey: string;
  paymentId: string | null;
  purchaseId: string;
  templateId: string;
  versionId: string | null;
  buyerUserId: string;
  creatorUserId: string;
  licenseType: string;
  currency: string;
  grossMinor: number;
  netMinor: number;
  processorFeeMinor: number;
  taxMinor: number;
  creatorMinor: number;
  platformMinor: number;
  creatorShareBps: number;
  platformShareBps: number;
  agreementId: string;
  status: string;
  createdAt: Date;
}): TemplateSaleRecord {
  return {
    ...row,
    licenseType: resolveLicenseType({ licenseType: row.licenseType }),
    status: row.status as TemplateSaleRecord["status"],
  };
}

function toEarning(row: {
  id: string;
  saleId: string;
  creatorUserId: string;
  amountMinor: number;
  currency: string;
  status: string;
  availableAt: Date;
  reserved: boolean;
  reversedAt: Date | null;
  walletTransactionId: string | null;
}): CreatorEarningRecord {
  return {
    ...row,
    status: row.status as CreatorEarningRecord["status"],
  };
}
