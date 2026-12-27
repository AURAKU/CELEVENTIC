import { randomUUID } from "node:crypto";
import {
  earningAvailableAt,
  resolveEarningStatus,
  resolveTemplateSaleAgreement,
  saleIdempotencyKey,
  splitCreatorCommission,
} from "@/lib/creators/commission";
import { licenseRequiresPayment } from "@/lib/creators/licenses";
import { quoteCreatorNetEarnings } from "@/lib/creators/pricing";
import {
  allocateCheckoutLines,
  CREATOR_COMMISSION_REVERSAL_WALLET_TYPE,
  CREATOR_COMMISSION_WALLET_TYPE,
  CREATOR_EARNINGS_WALLET_KIND,
  TEMPLATE_LICENSE_REVENUE_STREAM,
  templateLicenseCheckoutMetadata,
} from "@/lib/creators/revenue-ownership";
import { CREATOR_LIVE_PAYOUTS_ENABLED, CREATOR_PAYOUT_UNAVAILABLE_REASON } from "@/lib/creators/payout";
import { isCatalogueVisible } from "@/lib/creators/lifecycle";
import { CREATOR_NOTIFICATION_TYPES, type CreatorStore, type TemplateSaleRecord } from "./types";

export class CreatorCommerceError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "CreatorCommerceError";
  }
}

export class CreatorCommerceService {
  constructor(private readonly store: CreatorStore) {}

  async quotePurchase(buyerUserId: string, templateId: string) {
    const template = await this.requireCatalogueTemplate(templateId);
    if (template.createdById === buyerUserId) {
      return { owned: true, free: true, template };
    }
    if (await this.store.hasPurchase(buyerUserId, templateId)) {
      return { owned: true, alreadyOwned: true, template };
    }
    const priceMinor = template.priceMinor;
    const requiresPayment = licenseRequiresPayment(template.licenseType, priceMinor);
    const agreements = await this.store.listAgreements();
    const agreement = requiresPayment
      ? resolveTemplateSaleAgreement(
          agreements,
          new Date(),
          template.id,
          template.productType,
          template.createdById
        )
      : resolveTemplateSaleAgreement([], new Date());
    const quote = quoteCreatorNetEarnings({
      sellingPriceMinor: priceMinor,
      creatorShareBps: requiresPayment ? agreement.creatorShareBps : 0,
      currency: template.currency,
    });
    const allocation = allocateCheckoutLines([
      {
        stream: TEMPLATE_LICENSE_REVENUE_STREAM,
        amountMinor: priceMinor,
        currency: template.currency,
        label: "Template license",
      },
    ]);
    return {
      owned: false,
      alreadyOwned: false,
      requiresPayment,
      amountMinor: priceMinor,
      currency: template.currency,
      licenseType: template.licenseType,
      template,
      quote,
      allocation,
      checkoutMetadata: templateLicenseCheckoutMetadata({
        templateId: template.id,
        sellingPriceMinor: priceMinor,
        currency: template.currency,
        licenseType: template.licenseType,
      }),
    };
  }

  /**
   * Free licenses grant immediately. Paid licenses require a verified Payment row.
   * Abandoned / failed / pending payments never credit earnings.
   */
  async grantFreeLicense(buyerUserId: string, templateId: string) {
    const quote = await this.quotePurchase(buyerUserId, templateId);
    if (quote.alreadyOwned) {
      return { purchased: true, alreadyOwned: true, template: quote.template };
    }
    if (quote.owned && quote.free) {
      return { purchased: true, alreadyOwned: false, template: quote.template };
    }
    if (quote.requiresPayment) {
      throw new CreatorCommerceError("Paid templates require a verified checkout.", "requires_payment", {
        amountMinor: quote.amountMinor,
        currency: quote.currency,
      });
    }
    return this.recordFulfilledSale({
      buyerUserId,
      templateId,
      paymentId: null,
      grossMinor: 0,
      processorFeeMinor: 0,
      taxMinor: 0,
    });
  }

  async fulfillVerifiedPayment(paymentId: string) {
    const payment = await this.store.findVerifiedPayment(paymentId);
    if (!payment) throw new CreatorCommerceError("Payment not found.", "payment_missing");
    if (payment.status !== "SUCCESSFUL") {
      throw new CreatorCommerceError("Unverified payments cannot grant a license.", "payment_unverified");
    }
    const existing = await this.store.getSaleByPaymentId(payment.id);
    if (existing) return { sale: existing, alreadyApplied: true };

    const templateId =
      typeof payment.metadata?.templateId === "string" ? payment.metadata.templateId : null;
    const buyerUserId = payment.userId;
    if (!templateId || !buyerUserId) {
      throw new CreatorCommerceError("Payment is missing template or buyer.", "payment_incomplete");
    }
    return this.recordFulfilledSale({
      buyerUserId,
      templateId,
      paymentId: payment.id,
      grossMinor: payment.amountMinor,
      processorFeeMinor: Number(payment.metadata?.processorFeeMinor ?? 0) || 0,
      taxMinor: Number(payment.metadata?.taxMinor ?? 0) || 0,
    });
  }

  async reverseSale(paymentId: string, reason: "REFUND" | "CHARGEBACK") {
    const sale = await this.store.getSaleByPaymentId(paymentId);
    if (!sale) throw new CreatorCommerceError("Sale not found.", "sale_missing");
    if (sale.status !== "SUCCESSFUL") return { sale, alreadyReversed: true };

    const earning = await this.store.getEarningBySaleId(sale.id);
    if (earning && !earning.reversedAt) {
      earning.status = "REVERSED";
      earning.reversedAt = new Date();
      await this.store.updateEarning(earning);
      if (earning.amountMinor > 0) {
        await this.store.creditCreatorWallet({
          creatorUserId: sale.creatorUserId,
          amountMinor: -earning.amountMinor,
          currency: sale.currency,
          type: CREATOR_COMMISSION_REVERSAL_WALLET_TYPE,
          paymentId: `${paymentId}:reversal`,
          reference: `creator-reversal:${sale.id}`,
          description: `Reversed creator commission (${reason})`,
        });
      }
    }
    const next: TemplateSaleRecord = { ...sale, status: reason === "CHARGEBACK" ? "REVERSED" : "REFUNDED" };
    await this.store.updateSale(next);
    await this.store.notify(sale.creatorUserId, {
      type: CREATOR_NOTIFICATION_TYPES.REFUND,
      title: "Celeventic Creators",
      message: "A template sale was refunded. The related commission was reversed.",
      link: "/dashboard/design-studio/creators/earnings",
      dedupeKey: `${CREATOR_NOTIFICATION_TYPES.REFUND}:${sale.id}`,
    });
    await this.store.audit({
      action: "PAYMENT",
      entity: "TemplateSale",
      entityId: sale.id,
      details: { reason },
    });
    return { sale: next, alreadyReversed: false };
  }

  async earningsWorkspace(creatorUserId: string, now = new Date()) {
    const earnings = await this.store.listEarnings(creatorUserId);
    const sales = await this.store.listSalesForCreator(creatorUserId);
    const resolved = earnings.map((row) => ({
      ...row,
      status: resolveEarningStatus({
        reversed: Boolean(row.reversedAt) || row.status === "REVERSED",
        reserved: row.reserved,
        availableAt: row.availableAt,
        now,
        withdrawalsEnabled: CREATOR_LIVE_PAYOUTS_ENABLED,
      }),
    }));
    const sum = (status: string) =>
      resolved.filter((row) => row.status === status).reduce((acc, row) => acc + row.amountMinor, 0);
    const lifetime = resolved
      .filter((row) => row.status !== "REVERSED")
      .reduce((acc, row) => acc + row.amountMinor, 0);
    return {
      currency: resolved[0]?.currency ?? "GHS",
      lifetimeMinor: lifetime,
      pendingMinor: sum("PENDING"),
      availableMinor: sum("AVAILABLE"),
      reservedMinor: sum("RESERVED"),
      withdrawableMinor: CREATOR_LIVE_PAYOUTS_ENABLED ? sum("WITHDRAWABLE") : 0,
      payoutsEnabled: CREATOR_LIVE_PAYOUTS_ENABLED,
      payoutUnavailableReason: CREATOR_PAYOUT_UNAVAILABLE_REASON,
      sales: sales.map((sale) => ({
        id: sale.id,
        templateId: sale.templateId,
        licenseType: sale.licenseType,
        grossMinor: sale.grossMinor,
        creatorMinor: sale.creatorMinor,
        platformMinor: sale.platformMinor,
        status: sale.status,
        createdAt: sale.createdAt,
      })),
      earnings: resolved,
    };
  }

  private async recordFulfilledSale(input: {
    buyerUserId: string;
    templateId: string;
    paymentId: string | null;
    grossMinor: number;
    processorFeeMinor: number;
    taxMinor: number;
  }) {
    const template = await this.requireCatalogueTemplate(input.templateId);
    const key = saleIdempotencyKey({
      paymentId: input.paymentId,
      buyerUserId: input.buyerUserId,
      templateId: input.templateId,
      licenseType: template.licenseType,
    });
    const existing = await this.store.getSaleByIdempotency(key);
    if (existing) return { sale: existing, alreadyApplied: true, purchased: true };

    if (await this.store.hasPurchase(input.buyerUserId, input.templateId)) {
      return { purchased: true, alreadyOwned: true, sale: existing };
    }

    const agreements = await this.store.listAgreements();
    const paid = input.grossMinor > 0;
    const agreement = paid
      ? resolveTemplateSaleAgreement(
          agreements,
          new Date(),
          template.id,
          template.productType,
          template.createdById
        )
      : {
          id: "free-license",
          creatorShareBps: 0,
          platformShareBps: 10000,
          holdDays: 0,
          isActive: true,
          effectiveFrom: new Date(0),
          effectiveTo: null,
          templateId: null,
          productType: null,
          businessCategory: "CREATOR_TEMPLATE" as const,
          creatorUserId: null,
          promotional: false,
          minPriceMinor: null,
          maxPriceMinor: null,
          proposedForFounderReview: false,
        };
    const known = agreements.some((row) => row.id === agreement.id);
    if (!known) {
      await this.store.saveAgreement(agreement);
    }

    const split = splitCreatorCommission({
      grossMinor: input.grossMinor,
      processorFeeMinor: input.processorFeeMinor,
      taxMinor: input.taxMinor,
      creatorShareBps: agreement!.creatorShareBps,
    });

    const purchase = await this.store.insertPurchase({
      id: randomUUID(),
      userId: input.buyerUserId,
      templateId: template.id,
      amountMinor: split.grossMinor,
      currency: template.currency,
      versionId: template.publishedVersionId,
      licenseType: template.licenseType,
      paymentId: input.paymentId,
    });

    const sale = await this.store.insertSale({
      id: randomUUID(),
      idempotencyKey: key,
      paymentId: input.paymentId,
      purchaseId: purchase.id,
      templateId: template.id,
      versionId: template.publishedVersionId,
      buyerUserId: input.buyerUserId,
      creatorUserId: template.createdById,
      licenseType: template.licenseType,
      currency: template.currency,
      grossMinor: split.grossMinor,
      netMinor: split.netMinor,
      processorFeeMinor: split.processorFeeMinor,
      taxMinor: split.taxMinor,
      creatorMinor: split.creatorMinor,
      platformMinor: split.platformMinor,
      creatorShareBps: split.creatorShareBps,
      platformShareBps: split.platformShareBps,
      agreementId: agreement!.id,
      status: "SUCCESSFUL",
      createdAt: new Date(),
    });

    let walletTransactionId: string | null = null;
    if (split.creatorMinor > 0 && template.createdById !== input.buyerUserId) {
      const credit = await this.store.creditCreatorWallet({
        creatorUserId: template.createdById,
        amountMinor: split.creatorMinor,
        currency: template.currency,
        type: CREATOR_COMMISSION_WALLET_TYPE,
        paymentId: input.paymentId,
        reference: `creator-commission:${sale.id}`,
        description: "Creator template commission",
      });
      walletTransactionId = credit.transactionId;
      const availableAt = earningAvailableAt(sale.createdAt, agreement!.holdDays);
      await this.store.insertEarning({
        id: randomUUID(),
        saleId: sale.id,
        creatorUserId: template.createdById,
        amountMinor: split.creatorMinor,
        currency: template.currency,
        status: resolveEarningStatus({
          reversed: false,
          reserved: false,
          availableAt,
          now: sale.createdAt,
          withdrawalsEnabled: CREATOR_LIVE_PAYOUTS_ENABLED,
        }),
        availableAt,
        reserved: false,
        reversedAt: null,
        walletTransactionId,
      });
      await this.store.notify(template.createdById, {
        type: CREATOR_NOTIFICATION_TYPES.COMMISSION,
        title: "Celeventic Creators",
        message: "A customer licensed one of your templates. Commission was recorded on your earnings workspace.",
        link: "/dashboard/design-studio/creators/earnings",
        dedupeKey: `${CREATOR_NOTIFICATION_TYPES.COMMISSION}:${sale.id}`,
      });
    }

    await this.store.audit({
      userId: input.buyerUserId,
      action: "PAYMENT",
      entity: "TemplateSale",
      entityId: sale.id,
      details: {
        templateId: template.id,
        versionId: template.publishedVersionId,
        grossMinor: split.grossMinor,
        creatorMinor: split.creatorMinor,
        paymentId: input.paymentId,
        revenueStream: TEMPLATE_LICENSE_REVENUE_STREAM,
        walletKind: CREATOR_EARNINGS_WALLET_KIND,
      },
    });

    return { sale, purchased: true, alreadyApplied: false };
  }

  private async requireCatalogueTemplate(templateId: string) {
    const template = await this.store.getTemplate(templateId);
    if (!template || !isCatalogueVisible(template.lifecycleStatus, template.isActive, template.approvalStatus)) {
      throw new CreatorCommerceError("Template is not available in the catalogue.", "not_listed");
    }
    return template;
  }
}
