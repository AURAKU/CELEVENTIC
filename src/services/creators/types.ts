import type { TemplateBlock, TemplateCanvas } from "@/types/template-engine";
import type { CommissionAgreementSnapshot, CreatorEarningStatus } from "@/lib/creators/commission";
import type { TemplateLifecycleStatus } from "@/lib/creators/lifecycle";
import type { TemplateLicenseType } from "@/lib/creators/licenses";
import type { CreatorPayoutEligibility } from "@/lib/creators/payout";

export interface CreatorProfileRecord {
  id: string;
  userId: string;
  displayName: string;
  bio: string | null;
  username: string;
  countryCode: string | null;
  termsAcceptedAt: Date | null;
  termsVersion: string | null;
  celeYouUsername: string | null;
  payoutEligibility: CreatorPayoutEligibility;
  isVerified: boolean;
  isPublic: boolean;
  totalSales: number;
  createdAt: Date;
}

export interface CreatorTemplateRecord {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  productType: string;
  category: string;
  style: string;
  canvas: TemplateCanvas;
  blocks: TemplateBlock[];
  isPremium: boolean;
  priceMinor: number;
  currency: string;
  licenseType: TemplateLicenseType;
  lifecycleStatus: TemplateLifecycleStatus;
  approvalStatus: string;
  isFeatured: boolean;
  isActive: boolean;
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
}

export interface TemplateVersionRecord {
  id: string;
  templateId: string;
  version: number;
  canvas: TemplateCanvas;
  blocks: TemplateBlock[];
  immutable: boolean;
  publishedAt: Date | null;
}

export interface TemplateSaleRecord {
  id: string;
  idempotencyKey: string;
  paymentId: string | null;
  purchaseId: string;
  templateId: string;
  versionId: string | null;
  buyerUserId: string;
  creatorUserId: string;
  licenseType: TemplateLicenseType;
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
  status: "SUCCESSFUL" | "REFUNDED" | "REVERSED";
  createdAt: Date;
}

export interface CreatorEarningRecord {
  id: string;
  saleId: string;
  creatorUserId: string;
  amountMinor: number;
  currency: string;
  status: CreatorEarningStatus;
  availableAt: Date;
  reserved: boolean;
  reversedAt: Date | null;
  walletTransactionId: string | null;
}

export interface CreatorStore {
  findUser(id: string): Promise<{ id: string; name: string | null; role: string } | null>;
  findCeleYouUsername(userId: string): Promise<string | null>;
  getProfileByUserId(userId: string): Promise<CreatorProfileRecord | null>;
  getProfileByUsername(username: string): Promise<CreatorProfileRecord | null>;
  usernameTaken(username: string, exceptUserId?: string): Promise<boolean>;
  upsertProfile(profile: CreatorProfileRecord): Promise<CreatorProfileRecord>;

  getTemplate(id: string): Promise<CreatorTemplateRecord | null>;
  listTemplates(filter: {
    createdById?: string;
    catalogueOnly?: boolean;
    productType?: string;
    category?: string;
    search?: string;
    featured?: boolean;
    page: number;
    limit: number;
  }): Promise<{ items: CreatorTemplateRecord[]; total: number }>;
  saveTemplate(template: CreatorTemplateRecord): Promise<CreatorTemplateRecord>;
  insertVersion(version: TemplateVersionRecord): Promise<TemplateVersionRecord>;
  getVersion(id: string): Promise<TemplateVersionRecord | null>;
  getPublishedVersion(templateId: string, version: number): Promise<TemplateVersionRecord | null>;

  listAgreements(): Promise<CommissionAgreementSnapshot[]>;
  saveAgreement(agreement: CommissionAgreementSnapshot): Promise<CommissionAgreementSnapshot>;

  getSaleByIdempotency(key: string): Promise<TemplateSaleRecord | null>;
  getSaleByPaymentId(paymentId: string): Promise<TemplateSaleRecord | null>;
  insertSale(sale: TemplateSaleRecord): Promise<TemplateSaleRecord>;
  updateSale(sale: TemplateSaleRecord): Promise<TemplateSaleRecord>;
  listSalesForCreator(creatorUserId: string): Promise<TemplateSaleRecord[]>;

  getEarningBySaleId(saleId: string): Promise<CreatorEarningRecord | null>;
  insertEarning(earning: CreatorEarningRecord): Promise<CreatorEarningRecord>;
  updateEarning(earning: CreatorEarningRecord): Promise<CreatorEarningRecord>;
  listEarnings(creatorUserId: string): Promise<CreatorEarningRecord[]>;

  hasPurchase(userId: string, templateId: string): Promise<boolean>;
  insertPurchase(input: {
    id: string;
    userId: string;
    templateId: string;
    amountMinor: number;
    currency: string;
    versionId: string | null;
    licenseType: TemplateLicenseType;
    paymentId: string | null;
  }): Promise<{ id: string }>;

  creditCreatorWallet(input: {
    creatorUserId: string;
    amountMinor: number;
    currency: string;
    type: string;
    paymentId?: string | null;
    reference: string;
    description: string;
  }): Promise<{ transactionId: string }>;

  findVerifiedPayment(paymentId: string): Promise<{
    id: string;
    status: string;
    amountMinor: number;
    currency: string;
    userId: string | null;
    metadata: Record<string, unknown> | null;
  } | null>;

  notify(userId: string, input: { title: string; message: string; type: string; link?: string; dedupeKey?: string }): Promise<void>;
  audit(input: { userId?: string; action: "CREATE" | "UPDATE" | "PAYMENT" | "SUSPEND"; entity: string; entityId: string; details?: Record<string, unknown> }): Promise<void>;
}

export const CREATOR_NOTIFICATION_TYPES = {
  APPROVED: "creator.template.approved",
  CHANGES: "creator.template.changes_requested",
  REJECTED: "creator.template.rejected",
  PURCHASE: "creator.sale.purchase",
  COMMISSION: "creator.sale.commission",
  AVAILABLE: "creator.earnings.available",
  REFUND: "creator.sale.refund",
} as const;
