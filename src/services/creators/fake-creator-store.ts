import { randomUUID } from "node:crypto";
import type {
  CreatorEarningRecord,
  CreatorProfileRecord,
  CreatorStore,
  CreatorTemplateRecord,
  TemplateSaleRecord,
  TemplateVersionRecord,
} from "./types";
import type { CommissionAgreementSnapshot } from "@/lib/creators/commission";
import { isCatalogueVisible } from "@/lib/creators/lifecycle";

export function createFakeCreatorStore() {
  const users = new Map<string, { id: string; name: string | null; role: string }>();
  const celeYou = new Map<string, string>();
  const profiles = new Map<string, CreatorProfileRecord>();
  const templates = new Map<string, CreatorTemplateRecord>();
  const versions = new Map<string, TemplateVersionRecord>();
  const agreements: CommissionAgreementSnapshot[] = [];
  const sales = new Map<string, TemplateSaleRecord>();
  const earnings = new Map<string, CreatorEarningRecord>();
  const purchases = new Map<string, { userId: string; templateId: string; amountMinor: number; licenseType: string }>();
  const notifications: Array<{ userId: string; type: string; title: string; message: string; dedupeKey?: string }> = [];
  const audits: Array<{ entity: string; entityId: string; action: string }> = [];
  const payments = new Map<
    string,
    { id: string; status: string; amountMinor: number; currency: string; userId: string | null; metadata: Record<string, unknown> | null }
  >();
  const walletCredits: Array<{ creatorUserId: string; amountMinor: number; type: string; paymentId?: string | null; reference: string }> = [];

  const store: CreatorStore = {
    async findUser(id) {
      return users.get(id) ?? null;
    },
    async findCeleYouUsername(userId) {
      return celeYou.get(userId) ?? null;
    },
    async getProfileByUserId(userId) {
      return [...profiles.values()].find((row) => row.userId === userId) ?? null;
    },
    async getProfileByUsername(username) {
      return [...profiles.values()].find((row) => row.username === username) ?? null;
    },
    async usernameTaken(username, exceptUserId) {
      return [...profiles.values()].some((row) => row.username === username && row.userId !== exceptUserId);
    },
    async upsertProfile(profile) {
      profiles.set(profile.id, profile);
      return profile;
    },
    async getTemplate(id) {
      return templates.get(id) ?? null;
    },
    async listTemplates(filter) {
      let items = [...templates.values()];
      if (filter.createdById) items = items.filter((row) => row.createdById === filter.createdById);
      if (filter.catalogueOnly) {
        items = items.filter((row) =>
          isCatalogueVisible(row.lifecycleStatus, row.isActive, row.approvalStatus)
        );
      }
      if (filter.productType) items = items.filter((row) => row.productType === filter.productType);
      if (filter.category) items = items.filter((row) => row.category === filter.category);
      if (filter.featured) items = items.filter((row) => row.isFeatured);
      if (filter.search) {
        const needle = filter.search.toLowerCase();
        items = items.filter((row) => row.name.toLowerCase().includes(needle));
      }
      const total = items.length;
      const start = (filter.page - 1) * filter.limit;
      return { items: items.slice(start, start + filter.limit), total };
    },
    async saveTemplate(template) {
      templates.set(template.id, template);
      return template;
    },
    async insertVersion(version) {
      versions.set(version.id, version);
      return version;
    },
    async getVersion(id) {
      return versions.get(id) ?? null;
    },
    async getPublishedVersion(templateId, version) {
      return [...versions.values()].find((row) => row.templateId === templateId && row.version === version) ?? null;
    },
    async listAgreements() {
      return [...agreements];
    },
    async saveAgreement(agreement) {
      const idx = agreements.findIndex((row) => row.id === agreement.id);
      if (idx >= 0) agreements[idx] = agreement;
      else agreements.push(agreement);
      return agreement;
    },
    async getSaleByIdempotency(key) {
      return [...sales.values()].find((row) => row.idempotencyKey === key) ?? null;
    },
    async getSaleByPaymentId(paymentId) {
      return [...sales.values()].find((row) => row.paymentId === paymentId) ?? null;
    },
    async insertSale(sale) {
      sales.set(sale.id, sale);
      return sale;
    },
    async updateSale(sale) {
      sales.set(sale.id, sale);
      return sale;
    },
    async listSalesForCreator(creatorUserId) {
      return [...sales.values()].filter((row) => row.creatorUserId === creatorUserId);
    },
    async getEarningBySaleId(saleId) {
      return [...earnings.values()].find((row) => row.saleId === saleId) ?? null;
    },
    async insertEarning(earning) {
      earnings.set(earning.id, earning);
      return earning;
    },
    async updateEarning(earning) {
      earnings.set(earning.id, earning);
      return earning;
    },
    async listEarnings(creatorUserId) {
      return [...earnings.values()].filter((row) => row.creatorUserId === creatorUserId);
    },
    async hasPurchase(userId, templateId) {
      return [...purchases.values()].some((row) => row.userId === userId && row.templateId === templateId);
    },
    async insertPurchase(input) {
      purchases.set(input.id, {
        userId: input.userId,
        templateId: input.templateId,
        amountMinor: input.amountMinor,
        licenseType: input.licenseType,
      });
      return { id: input.id };
    },
    async creditCreatorWallet(input) {
      if (input.paymentId) {
        const existing = walletCredits.find((row) => row.paymentId === input.paymentId && row.type === input.type);
        if (existing) return { transactionId: existing.reference };
      }
      const transactionId = randomUUID();
      walletCredits.push({ ...input, reference: input.reference });
      return { transactionId };
    },
    async findVerifiedPayment(paymentId) {
      return payments.get(paymentId) ?? null;
    },
    async notify(userId, input) {
      if (input.dedupeKey && notifications.some((row) => row.userId === userId && row.dedupeKey === input.dedupeKey)) {
        return;
      }
      notifications.push({ userId, type: input.type, title: input.title, message: input.message, dedupeKey: input.dedupeKey });
    },
    async audit(input) {
      audits.push({ entity: input.entity, entityId: input.entityId, action: input.action });
    },
  };

  return {
    store,
    users,
    celeYou,
    profiles,
    templates,
    versions,
    agreements,
    sales,
    earnings,
    purchases,
    notifications,
    audits,
    payments,
    walletCredits,
  };
}
