import test from "node:test";
import assert from "node:assert/strict";
import { createFakeCreatorStore } from "../fake-creator-store";
import { CreatorProfileService } from "../creator-profile.service";
import { CreatorPublishService } from "../creator-publish.service";
import { CreatorCommerceService } from "../creator-commerce.service";
import type { CreatorTemplateRecord } from "../types";
import type { TemplateCanvas } from "@/types/template-engine";

const canvas: TemplateCanvas = { width: 1080, height: 1350, background: "#ffffff" };

function makeTemplate(partial: Partial<CreatorTemplateRecord> = {}): CreatorTemplateRecord {
  const now = new Date();
  return {
    id: partial.id ?? "tpl_invite",
    slug: "sample-invite",
    name: "Garden Invitation",
    description: "A sample invitation",
    productType: "INVITATION",
    category: "Wedding",
    style: "Floral",
    canvas,
    blocks: [{ id: "t1", type: "text", key: "title", x: 40, y: 80, content: "Welcome" }],
    isPremium: partial.isPremium ?? false,
    priceMinor: partial.priceMinor ?? 0,
    currency: "GHS",
    licenseType: partial.licenseType ?? "FREE",
    lifecycleStatus: partial.lifecycleStatus ?? "DRAFT",
    approvalStatus: "DRAFT",
    isFeatured: false,
    isActive: partial.isActive ?? false,
    originOfficial: false,
    rightsConfirmedAt: partial.rightsConfirmedAt ?? null,
    reviewNotes: null,
    currentVersion: 1,
    publishedVersionId: partial.publishedVersionId ?? null,
    createdById: partial.createdById ?? "creator_1",
    designerId: "creator_1",
    thumbnailUrl: null,
    previewUrl: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

function boot() {
  const fake = createFakeCreatorStore();
  fake.users.set("creator_1", { id: "creator_1", name: "Ama Designer", role: "ORGANIZER" });
  fake.users.set("buyer_1", { id: "buyer_1", name: "Kojo Host", role: "ORGANIZER" });
  fake.users.set("admin_1", { id: "admin_1", name: "Admin", role: "ADMIN" });
  fake.celeYou.set("creator_1", "ama.studio");
  const profiles = new CreatorProfileService(fake.store);
  const publish = new CreatorPublishService(fake.store);
  const commerce = new CreatorCommerceService(fake.store);
  return { fake, profiles, publish, commerce };
}

test("onboarding uses the same account and records terms", async () => {
  const { profiles, fake } = boot();
  const profile = await profiles.onboard("creator_1", {
    displayName: "Ama Studio",
    username: "ama.studio",
    countryCode: "GH",
    acceptTerms: true,
  });
  assert.equal(profile.userId, "creator_1");
  assert.equal(profile.username, "ama.studio");
  assert.equal(profile.celeYouUsername, "ama.studio");
  assert.equal(profile.payoutEligibility, "ELIGIBLE_GATED");
  assert.ok(profile.termsAcceptedAt);
  await assert.rejects(
    () =>
      profiles.onboard("buyer_1", {
        displayName: "Kojo",
        username: "ama.studio",
        acceptTerms: true,
      }),
    /taken/
  );
  assert.equal(fake.audits.length > 0, true);
});

test("unauthorized user cannot submit another creator template", async () => {
  const { profiles, publish, fake } = boot();
  await profiles.onboard("creator_1", {
    displayName: "Ama Studio",
    username: "ama.works",
    acceptTerms: true,
  });
  fake.templates.set("tpl_invite", makeTemplate());
  await assert.rejects(() => publish.submit("tpl_invite", "buyer_1", true), /Forbidden/);
});

test("publish lifecycle: draft to catalogue placement", async () => {
  const { profiles, publish, fake } = boot();
  await profiles.onboard("creator_1", {
    displayName: "Ama Studio",
    username: "ama.garden",
    acceptTerms: true,
  });
  fake.templates.set("tpl_invite", makeTemplate());
  const submitted = await publish.submit("tpl_invite", "creator_1", true);
  assert.equal(submitted.lifecycleStatus, "SUBMITTED");
  const published = await publish.adminReview("tpl_invite", "admin_1", "publish");
  assert.equal(published.lifecycleStatus, "PUBLISHED");
  assert.equal(published.isActive, true);
  assert.ok(published.publishedVersionId);
  const listed = await fake.store.listTemplates({ catalogueOnly: true, page: 1, limit: 12 });
  assert.equal(listed.total, 1);
  assert.equal(listed.items[0]?.id, "tpl_invite");
});

test("paid sale records exactly one commission and refund reverses it", async () => {
  const { profiles, publish, commerce, fake } = boot();
  await profiles.onboard("creator_1", {
    displayName: "Ama Studio",
    username: "ama.paid",
    acceptTerms: true,
  });
  fake.templates.set(
    "tpl_paid",
    makeTemplate({
      id: "tpl_paid",
      isPremium: true,
      priceMinor: 5000,
      licenseType: "PREMIUM",
      lifecycleStatus: "PUBLISHED",
      isActive: true,
      publishedVersionId: "ver_1",
    })
  );
  await fake.store.saveAgreement({
    id: "agr_live",
    creatorShareBps: 8500,
    platformShareBps: 1500,
    holdDays: 7,
    isActive: true,
    effectiveFrom: new Date("2020-01-01"),
    effectiveTo: null,
    templateId: null,
    productType: null,
    businessCategory: "CREATOR_TEMPLATE",
    proposedForFounderReview: false,
  });
  fake.payments.set("pay_1", {
    id: "pay_1",
    status: "SUCCESSFUL",
    amountMinor: 5000,
    currency: "GHS",
    userId: "buyer_1",
    metadata: { templateId: "tpl_paid", kind: "template-license" },
  });

  const first = await commerce.fulfillVerifiedPayment("pay_1");
  const replay = await commerce.fulfillVerifiedPayment("pay_1");
  assert.equal(first.alreadyApplied, false);
  assert.equal(replay.alreadyApplied, true);
  assert.equal(fake.sales.size, 1);
  assert.equal(fake.earnings.size, 1);
  const earning = [...fake.earnings.values()][0]!;
  assert.equal(earning.amountMinor, 4250);
  assert.equal(fake.walletCredits.filter((row) => row.type === "creator_commission").length, 1);
  assert.equal(
    fake.notifications.filter((row) => row.type === "creator.sale.commission").length,
    1
  );

  fake.payments.set("pay_fail", {
    id: "pay_fail",
    status: "FAILED",
    amountMinor: 5000,
    currency: "GHS",
    userId: "buyer_1",
    metadata: { templateId: "tpl_paid" },
  });
  await assert.rejects(() => commerce.fulfillVerifiedPayment("pay_fail"), /Unverified/);

  const refund = await commerce.reverseSale("pay_1", "REFUND");
  const refundReplay = await commerce.reverseSale("pay_1", "REFUND");
  assert.equal(refund.alreadyReversed, false);
  assert.equal(refundReplay.alreadyReversed, true);
  assert.equal([...fake.earnings.values()][0]?.status, "REVERSED");
  assert.ok(fake.walletCredits.some((row) => row.type === "creator_commission_reversal"));

  const workspace = await commerce.earningsWorkspace("creator_1");
  assert.equal(workspace.payoutsEnabled, false);
  assert.equal(workspace.withdrawableMinor, 0);
  assert.match(workspace.payoutUnavailableReason, /not enabled/);
});

test("ticket QR is not creator-controlled and versions stay immutable for entitlements", async () => {
  const { profiles, publish, fake } = boot();
  await profiles.onboard("creator_1", {
    displayName: "Ama Studio",
    username: "ama.tickets",
    acceptTerms: true,
  });
  fake.templates.set(
    "tpl_ticket",
    makeTemplate({
      id: "tpl_ticket",
      productType: "TICKET",
      name: "Gold Admit",
      blocks: [
        {
          id: "qr1",
          type: "qr",
          key: "qr",
          x: 40,
          y: 40,
          size: 120,
          color: "#111111",
          locked: true,
          content: "celeventic:preview:template",
        },
      ],
    })
  );
  await publish.submit("tpl_ticket", "creator_1", true);
  const published = await publish.adminReview("tpl_ticket", "admin_1", "publish");
  const versionId = published.publishedVersionId!;
  const version = await fake.store.getVersion(versionId);
  assert.equal(version?.immutable, true);
  assert.equal(version?.blocks[0]?.content, "celeventic:preview:template");

  published.blocks = [
    {
      id: "qr1",
      type: "qr",
      key: "qr",
      x: 40,
      y: 40,
      size: 120,
      color: "#111111",
      content: "https://evil.example/admission",
    },
  ];
  await fake.store.saveTemplate(published);
  const frozen = await fake.store.getVersion(versionId);
  assert.equal(frozen?.blocks[0]?.content, "celeventic:preview:template");
});

test("paid sale without a stored agreement uses the live 15/85 default", async () => {
  const { profiles, commerce, fake } = boot();
  await profiles.onboard("creator_1", {
    displayName: "Ama Studio",
    username: "ama.default",
    acceptTerms: true,
  });
  fake.templates.set(
    "tpl_default",
    makeTemplate({
      id: "tpl_default",
      isPremium: true,
      priceMinor: 10000,
      licenseType: "PREMIUM",
      lifecycleStatus: "PUBLISHED",
      isActive: true,
      publishedVersionId: "ver_d",
    })
  );
  fake.payments.set("pay_default", {
    id: "pay_default",
    status: "SUCCESSFUL",
    amountMinor: 10000,
    currency: "GHS",
    userId: "buyer_1",
    metadata: { templateId: "tpl_default", kind: "template-license", processorFeeMinor: 200 },
  });
  const result = await commerce.fulfillVerifiedPayment("pay_default");
  assert.equal(result.alreadyApplied, false);
  const sale = [...fake.sales.values()][0]!;
  assert.equal(sale.creatorShareBps, 8500);
  assert.equal(sale.platformShareBps, 1500);
  assert.equal(sale.netMinor, 9800);
  assert.equal(sale.creatorMinor, 8330);
});

test("purchase snapshots shares; later admin rate changes do not rewrite historical earnings", async () => {
  const { profiles, commerce, fake } = boot();
  await profiles.onboard("creator_1", {
    displayName: "Ama Studio",
    username: "ama.snap",
    acceptTerms: true,
  });
  fake.templates.set(
    "tpl_snap",
    makeTemplate({
      id: "tpl_snap",
      isPremium: true,
      priceMinor: 10000,
      licenseType: "PREMIUM",
      lifecycleStatus: "PUBLISHED",
      isActive: true,
      publishedVersionId: "ver_s",
    })
  );
  await fake.store.saveAgreement({
    id: "agr_snap",
    creatorShareBps: 8500,
    platformShareBps: 1500,
    holdDays: 7,
    isActive: true,
    effectiveFrom: new Date("2020-01-01"),
    effectiveTo: null,
    templateId: null,
    productType: null,
    businessCategory: "CREATOR_TEMPLATE",
    proposedForFounderReview: false,
  });
  fake.payments.set("pay_snap", {
    id: "pay_snap",
    status: "SUCCESSFUL",
    amountMinor: 10000,
    currency: "GHS",
    userId: "buyer_1",
    metadata: { templateId: "tpl_snap" },
  });
  await commerce.fulfillVerifiedPayment("pay_snap");
  await fake.store.saveAgreement({
    id: "agr_snap",
    creatorShareBps: 5000,
    platformShareBps: 5000,
    holdDays: 7,
    isActive: true,
    effectiveFrom: new Date("2026-12-31"),
    effectiveTo: null,
    templateId: null,
    productType: null,
    businessCategory: "CREATOR_TEMPLATE",
    proposedForFounderReview: false,
  });
  const sale = [...fake.sales.values()][0]!;
  const earning = [...fake.earnings.values()][0]!;
  assert.equal(sale.creatorShareBps, 8500);
  assert.equal(sale.creatorMinor, 8500);
  assert.equal(earning.amountMinor, 8500);
});

test("price changes apply to future purchases only and do not rewrite past licenses", async () => {
  const { profiles, publish, commerce, fake } = boot();
  await profiles.onboard("creator_1", {
    displayName: "Ama Studio",
    username: "ama.price",
    acceptTerms: true,
  });
  fake.templates.set(
    "tpl_price",
    makeTemplate({
      id: "tpl_price",
      isPremium: true,
      priceMinor: 10000,
      licenseType: "COMMERCIAL",
      lifecycleStatus: "PUBLISHED",
      isActive: true,
      publishedVersionId: "ver_p",
    })
  );
  fake.payments.set("pay_price", {
    id: "pay_price",
    status: "SUCCESSFUL",
    amountMinor: 10000,
    currency: "GHS",
    userId: "buyer_1",
    metadata: { templateId: "tpl_price", kind: "template-license" },
  });
  await commerce.fulfillVerifiedPayment("pay_price");
  const before = [...fake.sales.values()][0]!;
  const purchaseBefore = [...fake.purchases.values()][0]!;
  await publish.updatePricing("tpl_price", "creator_1", { licenseType: "EXCLUSIVE", priceMinor: 20000 });
  const after = [...fake.sales.values()][0]!;
  const purchaseAfter = [...fake.purchases.values()][0]!;
  assert.equal(before.grossMinor, 10000);
  assert.equal(after.grossMinor, 10000);
  assert.equal(after.creatorShareBps, before.creatorShareBps);
  assert.equal(purchaseBefore.amountMinor, 10000);
  assert.equal(purchaseAfter.amountMinor, 10000);
  assert.equal(fake.templates.get("tpl_price")?.priceMinor, 20000);
  assert.equal(fake.templates.get("tpl_price")?.licenseType, "EXCLUSIVE");
  const quote = await commerce.quotePurchase("buyer_1", "tpl_price");
  assert.equal(quote.alreadyOwned, true);
});

test("template commission credits are idempotent and stay off the ticket ledger", async () => {
  const { profiles, commerce, fake } = boot();
  await profiles.onboard("creator_1", {
    displayName: "Ama Studio",
    username: "ama.ledger",
    acceptTerms: true,
  });
  fake.templates.set(
    "tpl_ledger",
    makeTemplate({
      id: "tpl_ledger",
      isPremium: true,
      priceMinor: 4000,
      licenseType: "PREMIUM",
      lifecycleStatus: "PUBLISHED",
      isActive: true,
      publishedVersionId: "ver_l",
    })
  );
  fake.payments.set("pay_ledger", {
    id: "pay_ledger",
    status: "SUCCESSFUL",
    amountMinor: 4000,
    currency: "GHS",
    userId: "buyer_1",
    metadata: { templateId: "tpl_ledger", kind: "template-license", revenueStream: "TEMPLATE_LICENSE" },
  });
  await commerce.fulfillVerifiedPayment("pay_ledger");
  await commerce.fulfillVerifiedPayment("pay_ledger");
  const credits = fake.walletCredits.filter((row) => row.type === "creator_commission");
  assert.equal(credits.length, 1);
  assert.equal(credits[0]?.amountMinor, 3400);
  const quote = await commerce.quotePurchase("buyer_2", "tpl_ledger");
  assert.equal(quote.allocation?.templateLicenseMinor, 4000);
  assert.equal(quote.allocation?.eventTicketProceedsMinor, 0);
  assert.equal(quote.allocation?.creatorEligibleMinor, 4000);
});

test("a free catalogue license is stored for the buyer instead of returning mock ownership", async () => {
  const { profiles, commerce, fake } = boot();
  await profiles.onboard("creator_1", {
    displayName: "Ama Studio",
    username: "ama.free",
    acceptTerms: true,
  });
  fake.templates.set(
    "tpl_free",
    makeTemplate({
      id: "tpl_free",
      isPremium: false,
      priceMinor: 0,
      licenseType: "FREE",
      lifecycleStatus: "PUBLISHED",
      approvalStatus: "APPROVED",
      isActive: true,
      publishedVersionId: "ver_free",
    })
  );
  const quote = await commerce.quotePurchase("buyer_1", "tpl_free");
  assert.equal(quote.owned, false);
  assert.equal(quote.requiresPayment, false);
  const granted = await commerce.grantFreeLicense("buyer_1", "tpl_free");
  assert.equal(granted.purchased, true);
  assert.equal(await fake.store.hasPurchase("buyer_1", "tpl_free"), true);
  const again = await commerce.grantFreeLicense("buyer_1", "tpl_free");
  assert.equal(again.alreadyOwned, true);
});
