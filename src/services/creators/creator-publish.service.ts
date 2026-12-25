import { randomUUID } from "node:crypto";
import type { TemplateBlock, TemplateCanvas } from "@/types/template-engine";
import { canTransitionLifecycle, mapLegacyApproval, toLegacyApprovalStatus, type TemplateLifecycleStatus } from "@/lib/creators/lifecycle";
import {
  isCreatorSelectableLicenseType,
  resolveLicenseType,
  type TemplateLicenseType,
} from "@/lib/creators/licenses";
import { marketplacePriceBounds, premiumFromLicense, quoteCreatorNetEarnings } from "@/lib/creators/pricing";
import { resolveTemplateSaleAgreement } from "@/lib/creators/commission";
import { validateCreatorTemplate } from "@/lib/creators/validation";
import { sanitizeTemplateBlocks } from "@/lib/creators/sanitize";
import { CREATOR_PREVIEW_QR_TOKEN } from "@/lib/creators/synthetic-preview";
import { CREATOR_NOTIFICATION_TYPES, type CreatorStore, type CreatorTemplateRecord } from "./types";

export class CreatorPublishError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly issues?: Array<{ code: string; message: string }>
  ) {
    super(message);
    this.name = "CreatorPublishError";
  }
}

function ghsToMinor(price: number): number {
  return Math.round(Number(price) * 100);
}

export class CreatorPublishService {
  constructor(private readonly store: CreatorStore) {}

  async requireCreator(userId: string) {
    const profile = await this.store.getProfileByUserId(userId);
    if (!profile?.termsAcceptedAt) {
      throw new CreatorPublishError("Register as a creator before publishing.", "not_onboarded");
    }
    return profile;
  }

  async validate(templateId: string, userId: string) {
    const template = await this.requireOwned(templateId, userId);
    const quote = await this.quoteForTemplate(template);
    return {
      issues: await this.issuesFor(template),
      template,
      quote,
    };
  }

  /**
   * Creator-controlled selling price and license. Updates DesignTemplate only.
   * Existing TemplatePurchase / TemplateSale snapshots are never rewritten.
   */
  async updatePricing(
    templateId: string,
    userId: string,
    input: { licenseType: string; priceMinor?: number; priceMajor?: unknown; currency?: string }
  ) {
    const template = await this.requireOwned(templateId, userId);
    if (!isCreatorSelectableLicenseType(input.licenseType)) {
      throw new CreatorPublishError("Choose a supported license.", "license_type");
    }
    template.licenseType = input.licenseType as TemplateLicenseType;
    if (typeof input.priceMinor === "number") template.priceMinor = Math.max(0, Math.trunc(input.priceMinor));
    else if (input.priceMajor !== undefined) {
      const { majorToMinor } = await import("@/lib/creators/pricing");
      template.priceMinor = majorToMinor(input.priceMajor, input.currency ?? template.currency);
    }
    if (input.currency) template.currency = input.currency.trim().toUpperCase() || template.currency;
    template.isPremium = premiumFromLicense(template.licenseType, template.priceMinor);
    const issues = await this.issuesFor(template);
    const priceIssues = issues.filter((issue) => issue.field === "price" || issue.field === "licenseType" || issue.code.startsWith("price") || issue.code.startsWith("license") || issue.code === "free_price");
    if (priceIssues.length) {
      throw new CreatorPublishError("Fix pricing before saving.", "validation_failed", priceIssues);
    }
    const saved = await this.store.saveTemplate(template);
    await this.store.audit({
      userId,
      action: "UPDATE",
      entity: "DesignTemplate",
      entityId: saved.id,
      details: {
        priceMinor: saved.priceMinor,
        licenseType: saved.licenseType,
        futurePurchasesOnly: true,
      },
    });
    return { template: saved, quote: await this.quoteForTemplate(saved) };
  }

  async quoteForTemplate(template: CreatorTemplateRecord) {
    const agreements = await this.store.listAgreements();
    const agreement = resolveTemplateSaleAgreement(
      agreements,
      new Date(),
      template.id,
      template.productType,
      template.createdById
    );
    return quoteCreatorNetEarnings({
      sellingPriceMinor: template.priceMinor,
      creatorShareBps: agreement.creatorShareBps,
      currency: template.currency,
    });
  }

  async submit(templateId: string, userId: string, rightsConfirmed: boolean) {
    const template = await this.requireOwned(templateId, userId);
    if (rightsConfirmed) template.rightsConfirmedAt = new Date();
    const issues = await this.issuesFor(template);
    if (issues.length) {
      throw new CreatorPublishError("Fix validation issues before submitting.", "validation_failed", issues);
    }
    return this.transition(template, "SUBMITTED", "creator", userId);
  }

  async adminReview(
    templateId: string,
    adminUserId: string,
    action: "review" | "request_changes" | "approve" | "publish" | "reject" | "suspend" | "unpublish",
    notes?: string
  ) {
    const template = await this.store.getTemplate(templateId);
    if (!template) throw new CreatorPublishError("Template not found.", "not_found");
    const nextMap: Record<typeof action, TemplateLifecycleStatus> = {
      review: "IN_REVIEW",
      request_changes: "CHANGES_REQUESTED",
      approve: "APPROVED",
      publish: "PUBLISHED",
      reject: "REJECTED",
      suspend: "SUSPENDED",
      unpublish: "UNPUBLISHED",
    };
    if (notes) template.reviewNotes = notes;
    if (action === "approve" || action === "publish") {
      const issues = await this.issuesFor(template);
      if (issues.length) {
        throw new CreatorPublishError("Template still fails validation.", "validation_failed", issues);
      }
    }
    const saved = await this.transition(template, nextMap[action], "admin", adminUserId);
    if (action === "publish") {
      await this.snapshotPublishedVersion(saved);
    }
    const notifyType =
      action === "approve" || action === "publish"
        ? CREATOR_NOTIFICATION_TYPES.APPROVED
        : action === "request_changes"
          ? CREATOR_NOTIFICATION_TYPES.CHANGES
          : action === "reject"
            ? CREATOR_NOTIFICATION_TYPES.REJECTED
            : null;
    if (notifyType && saved.designerId) {
      await this.store.notify(saved.designerId, {
        type: notifyType,
        title: "Celeventic Creators",
        message:
          action === "publish"
            ? "Your template was approved and published."
            : action === "request_changes"
              ? "Changes were requested on your template."
              : action === "reject"
                ? "Your template was not approved."
                : "Your template was approved.",
        link: "/dashboard/design-studio/creators/templates",
        dedupeKey: `${notifyType}:${saved.id}:${saved.lifecycleStatus}`,
      });
    }
    return saved;
  }

  async snapshotPublishedVersion(template: CreatorTemplateRecord) {
    const versionNumber = template.publishedVersionId
      ? template.currentVersion + 1
      : Math.max(1, template.currentVersion);
    const version = await this.store.insertVersion({
      id: randomUUID(),
      templateId: template.id,
      version: versionNumber,
      canvas: template.canvas,
      blocks: template.blocks,
      immutable: true,
      publishedAt: new Date(),
    });
    template.currentVersion = version.version;
    template.publishedVersionId = version.id;
    template.lifecycleStatus = "PUBLISHED";
    template.approvalStatus = toLegacyApprovalStatus("PUBLISHED");
    template.isActive = true;
    await this.store.saveTemplate(template);
    return version;
  }

  private async issuesFor(template: CreatorTemplateRecord) {
    const agreements = await this.store.listAgreements();
    return validateCreatorTemplate({
      name: template.name,
      description: template.description,
      category: template.category,
      style: template.style,
      productType: template.productType,
      licenseType: template.licenseType,
      priceMinor: template.priceMinor,
      currency: template.currency,
      priceBounds: marketplacePriceBounds(agreements),
      canvas: template.canvas,
      blocks: template.blocks,
      rightsConfirmed: Boolean(template.rightsConfirmedAt),
      originOfficial: template.originOfficial,
    });
  }

  private async requireOwned(templateId: string, userId: string) {
    const template = await this.store.getTemplate(templateId);
    if (!template) throw new CreatorPublishError("Template not found.", "not_found");
    if (template.createdById !== userId) throw new CreatorPublishError("Forbidden.", "forbidden");
    return template;
  }

  private async transition(
    template: CreatorTemplateRecord,
    to: TemplateLifecycleStatus,
    actor: "creator" | "admin",
    actorId: string
  ) {
    const from = mapLegacyApproval(template.lifecycleStatus);
    if (!canTransitionLifecycle(from, to, actor)) {
      throw new CreatorPublishError(`Cannot move from ${from} to ${to}.`, "illegal_transition");
    }
    const sanitized = sanitizeTemplateBlocks(template.blocks);
    template.blocks = sanitized.blocks.map((block) =>
      block.type === "qr" ? { ...block, content: CREATOR_PREVIEW_QR_TOKEN, locked: true } : block
    );
    template.lifecycleStatus = to;
    template.approvalStatus = toLegacyApprovalStatus(to);
    if (to === "PUBLISHED") template.isActive = true;
    if (to === "SUSPENDED" || to === "UNPUBLISHED" || to === "ARCHIVED" || to === "REJECTED") {
      template.isActive = to === "UNPUBLISHED" ? false : template.isActive && to === "PUBLISHED";
      if (to !== "PUBLISHED") template.isActive = false;
    }
    if (actor === "creator") template.designerId = actorId;
    const saved = await this.store.saveTemplate(template);
    await this.store.audit({
      userId: actorId,
      action: "UPDATE",
      entity: "DesignTemplate",
      entityId: saved.id,
      details: { from, to },
    });
    return saved;
  }
}

export function hydrateCreatorTemplate(
  row: {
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
    createdById: string;
    designerId: string | null;
    thumbnailUrl: string | null;
    previewUrl: string | null;
    createdAt: Date;
    updatedAt: Date;
    licenseType?: string | null;
    lifecycleStatus?: string | null;
    originOfficial?: boolean | null;
    rightsConfirmedAt?: Date | null;
    reviewNotes?: string | null;
    currentVersion?: number | null;
    publishedVersionId?: string | null;
  }
): CreatorTemplateRecord {
  const licenseType = resolveLicenseType({
    licenseType: row.licenseType,
    isPremium: row.isPremium,
    price: row.price,
  });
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
    priceMinor: ghsToMinor(row.price),
    currency: "GHS",
    licenseType,
    lifecycleStatus: mapLegacyApproval(row.lifecycleStatus || row.approvalStatus),
    approvalStatus: row.approvalStatus,
    isFeatured: row.isFeatured,
    isActive: row.isActive,
    originOfficial: Boolean(row.originOfficial),
    rightsConfirmedAt: row.rightsConfirmedAt ?? null,
    reviewNotes: row.reviewNotes ?? null,
    currentVersion: row.currentVersion ?? 1,
    publishedVersionId: row.publishedVersionId ?? null,
    createdById: row.createdById,
    designerId: row.designerId,
    thumbnailUrl: row.thumbnailUrl,
    previewUrl: row.previewUrl,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
