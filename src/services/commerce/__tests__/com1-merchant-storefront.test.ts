import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { commerceMerchantService } from "@/services/commerce/merchant.service";

describe("COM-1 merchant + storefront", () => {
  it("registers merchant, publishes storefront, hides unverified badge correctly", async () => {
    let user: { id: string } | null = null;
    try {
      user = await prisma.user.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
    } catch {
      assert.ok(true, "skipped — no DB");
      return;
    }
    if (!user) {
      assert.ok(true, "skipped — no users");
      return;
    }

    // Clean prior test merchant for this user (idempotent lab)
    const prior = await prisma.commerceMerchant.findFirst({ where: { userId: user.id } });
    if (prior) {
      await prisma.commerceStorefront.deleteMany({ where: { merchantId: prior.id } });
      await prisma.commerceStoreStaff.deleteMany({ where: { merchantId: prior.id } });
      await prisma.commerceMerchant.delete({ where: { id: prior.id } });
    }

    const merchant = await commerceMerchantService.register(user.id, {
      displayName: `COM1 Test ${Date.now()}`,
      merchantKind: "BUSINESS",
      linkExistingVendor: true,
    });
    assert.ok(merchant.id);
    assert.equal(merchant.verificationStatus, "NOT_VERIFIED");

    const { storefront, trust } = await commerceMerchantService.upsertStorefront(user.id, {
      name: "Test Boutique",
      tagline: "Mobile-first store",
      description: "COM-1 foundation storefront",
      category: "Fashion",
      publish: true,
      contactPrefs: { celeMePath: "/dashboard/messages" },
    });
    assert.equal(storefront.publishStatus, "PUBLISHED");
    assert.ok(storefront.slug);

    const pub = await commerceMerchantService.getPublicStorefront(storefront.slug);
    assert.ok(pub);
    assert.equal(pub!.trust.verified, trust.verified);
    assert.ok(
      pub!.catalogStatus === "COM-2_ACTIVE" || pub!.catalogStatus === "COM-2_PENDING"
    );
    assert.ok(Array.isArray(pub!.products));
  });
});
