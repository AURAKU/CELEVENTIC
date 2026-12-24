import test from "node:test";
import assert from "node:assert/strict";
import {
  splitCreatorCommission,
  selectCommissionAgreement,
  resolveTemplateSaleAgreement,
  saleIdempotencyKey,
  resolveEarningStatus,
  DEFAULT_ACTIVE_CREATOR_SHARE_BPS,
  DEFAULT_ACTIVE_PLATFORM_SHARE_BPS,
  type CommissionAgreementSnapshot,
} from "../commission";

function agreement(partial: Partial<CommissionAgreementSnapshot>): CommissionAgreementSnapshot {
  return {
    id: partial.id ?? "agr_default",
    creatorShareBps: partial.creatorShareBps ?? 8500,
    platformShareBps: partial.platformShareBps ?? 1500,
    holdDays: partial.holdDays ?? 7,
    isActive: partial.isActive ?? true,
    effectiveFrom: partial.effectiveFrom ?? new Date("2020-01-01"),
    effectiveTo: partial.effectiveTo ?? null,
    templateId: partial.templateId ?? null,
    productType: partial.productType ?? null,
    businessCategory: partial.businessCategory ?? "CREATOR_TEMPLATE",
    creatorUserId: partial.creatorUserId ?? null,
    promotional: partial.promotional ?? false,
    minPriceMinor: partial.minPriceMinor ?? null,
    maxPriceMinor: partial.maxPriceMinor ?? null,
    proposedForFounderReview: partial.proposedForFounderReview ?? false,
  };
}

test("default 15/85 split uses integer minor units of net after disclosed fees", () => {
  assert.equal(DEFAULT_ACTIVE_CREATOR_SHARE_BPS, 8500);
  assert.equal(DEFAULT_ACTIVE_PLATFORM_SHARE_BPS, 1500);
  const split = splitCreatorCommission({ grossMinor: 10000, creatorShareBps: 8500, processorFeeMinor: 200, taxMinor: 0 });
  assert.equal(split.netMinor, 9800);
  assert.equal(split.creatorMinor, 8330);
  assert.equal(split.platformMinor, 1470);
  assert.equal(split.creatorMinor + split.platformMinor, split.netMinor);
  assert.ok(split.creatorMinor + split.platformMinor + split.processorFeeMinor <= split.grossMinor);
});

test("admin-changed shares are used instead of the 15/85 default", () => {
  const custom = splitCreatorCommission({ grossMinor: 1000, creatorShareBps: 5000 });
  assert.equal(custom.creatorMinor, 500);
  assert.equal(custom.platformMinor, 500);
});

test("template-specific agreement wins over category default", () => {
  const at = new Date("2026-06-01");
  const chosen = selectCommissionAgreement(
    [
      agreement({ id: "default", creatorShareBps: 8500, businessCategory: "CREATOR_TEMPLATE" }),
      agreement({ id: "tpl", creatorShareBps: 9000, templateId: "tpl_1", businessCategory: "CREATOR_TEMPLATE" }),
    ],
    at,
    "tpl_1",
    "INVITATION",
    "CREATOR_TEMPLATE"
  );
  assert.equal(chosen?.id, "tpl");
});

test("category policies are independent: vendor 10% does not change template 15/85", () => {
  const at = new Date("2026-06-01");
  const template = selectCommissionAgreement(
    [
      agreement({ id: "tpl", creatorShareBps: 8500, platformShareBps: 1500, businessCategory: "CREATOR_TEMPLATE" }),
      agreement({ id: "vendor", creatorShareBps: 9000, platformShareBps: 1000, businessCategory: "VENDOR_SERVICE" }),
    ],
    at,
    "tpl_1",
    "INVITATION",
    "CREATOR_TEMPLATE"
  );
  const vendor = selectCommissionAgreement(
    [
      agreement({ id: "tpl", creatorShareBps: 8500, platformShareBps: 1500, businessCategory: "CREATOR_TEMPLATE" }),
      agreement({ id: "vendor", creatorShareBps: 9000, platformShareBps: 1000, businessCategory: "VENDOR_SERVICE" }),
    ],
    at,
    null,
    null,
    "VENDOR_SERVICE"
  );
  assert.equal(template?.id, "tpl");
  assert.equal(vendor?.id, "vendor");
  assert.equal(template?.creatorShareBps, 8500);
  assert.equal(vendor?.creatorShareBps, 9000);
});

test("inactive and proposed-only rows do not apply unless isActive and not proposed", () => {
  const at = new Date("2026-06-01");
  const chosen = selectCommissionAgreement(
    [agreement({ id: "off", isActive: false, proposedForFounderReview: true })],
    at,
    "tpl_1",
    "INVITATION",
    "CREATOR_TEMPLATE"
  );
  assert.equal(chosen, null);
});

test("paid sales fall back to the live 15/85 default without a stored agreement", () => {
  const chosen = resolveTemplateSaleAgreement([], new Date(), "tpl_1", "INVITATION");
  assert.equal(chosen.creatorShareBps, 8500);
  assert.equal(chosen.platformShareBps, 1500);
  assert.equal(chosen.isActive, true);
  assert.equal(chosen.proposedForFounderReview, false);
});

test("idempotency key is stable per payment and distinct across payments", () => {
  const a = saleIdempotencyKey({ paymentId: "pay_1", buyerUserId: "u1", templateId: "t1", licenseType: "PREMIUM" });
  const b = saleIdempotencyKey({ paymentId: "pay_1", buyerUserId: "u1", templateId: "t1", licenseType: "PREMIUM" });
  const c = saleIdempotencyKey({ paymentId: "pay_2", buyerUserId: "u1", templateId: "t1", licenseType: "PREMIUM" });
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test("creator-specific agreement beats category default and loses to template exception", () => {
  const at = new Date("2026-06-01");
  const chosen = selectCommissionAgreement(
    [
      agreement({ id: "cat", creatorShareBps: 8500, businessCategory: "CREATOR_TEMPLATE" }),
      agreement({ id: "creator", creatorShareBps: 9000, businessCategory: "CREATOR_TEMPLATE", creatorUserId: "creator_1" }),
      agreement({ id: "tpl", creatorShareBps: 8000, templateId: "tpl_1", businessCategory: "CREATOR_TEMPLATE" }),
    ],
    at,
    "tpl_1",
    "INVITATION",
    "CREATOR_TEMPLATE",
    "creator_1"
  );
  assert.equal(chosen?.id, "tpl");
  const creatorOnly = selectCommissionAgreement(
    [
      agreement({ id: "cat", creatorShareBps: 8500, businessCategory: "CREATOR_TEMPLATE" }),
      agreement({ id: "creator", creatorShareBps: 9000, businessCategory: "CREATOR_TEMPLATE", creatorUserId: "creator_1" }),
    ],
    at,
    "tpl_other",
    "INVITATION",
    "CREATOR_TEMPLATE",
    "creator_1"
  );
  assert.equal(creatorOnly?.id, "creator");
});

test("proposed-for-review rows never block the live 15/85 default", () => {
  const chosen = resolveTemplateSaleAgreement(
    [agreement({ id: "proposed", proposedForFounderReview: true, isActive: false, creatorShareBps: 7000 })],
    new Date(),
    "tpl_1",
    "INVITATION"
  );
  assert.equal(chosen.creatorShareBps, 8500);
  assert.equal(chosen.proposedForFounderReview, false);
  assert.equal(chosen.isActive, true);
});

test("withdrawals stay gated: available is not withdrawable", () => {
  const status = resolveEarningStatus({
    reversed: false,
    reserved: false,
    availableAt: new Date("2020-01-01"),
    now: new Date("2026-01-01"),
    withdrawalsEnabled: false,
  });
  assert.equal(status, "AVAILABLE");
});
