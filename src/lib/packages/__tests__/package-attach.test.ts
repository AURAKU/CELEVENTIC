import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isPaidPackagePrice,
  paidPackageAttachDecision,
  paymentMetadataUnlocksPackage,
  PackageAttachError,
  PAID_PACKAGE_ATTACH_REFUSAL,
} from "../package-attach";

describe("paid package attach gate", () => {
  it("treats a zero price as a free package", () => {
    assert.equal(isPaidPackagePrice(0), false);
    assert.equal(isPaidPackagePrice("0"), false);
    assert.equal(isPaidPackagePrice(299), true);
  });

  it("lets an organizer attach a free package", () => {
    const decision = paidPackageAttachDecision({
      price: 0,
      role: "ORGANIZER",
      alreadyAttached: false,
      paymentUnlocked: false,
    });
    assert.equal(decision.allowed, true);
    assert.equal(decision.reason, "free");
  });

  it("refuses an unpaid organizer paid-package attach", () => {
    const decision = paidPackageAttachDecision({
      price: 299,
      role: "ORGANIZER",
      alreadyAttached: false,
      paymentUnlocked: false,
    });
    assert.equal(decision.allowed, false);
    assert.equal(decision.reason, "payment-required");
  });

  it("allows attach after a completed package payment", () => {
    const decision = paidPackageAttachDecision({
      price: 299,
      role: "ORGANIZER",
      alreadyAttached: false,
      paymentUnlocked: true,
    });
    assert.equal(decision.allowed, true);
    assert.equal(decision.reason, "paid");
  });

  it("keeps the existing platform-admin package bypass", () => {
    const decision = paidPackageAttachDecision({
      price: 1499,
      role: "SUPER_ADMIN",
      alreadyAttached: false,
      paymentUnlocked: false,
    });
    assert.equal(decision.allowed, true);
    assert.equal(decision.reason, "admin");
  });

  it("does not rewrite an already attached paid package", () => {
    const decision = paidPackageAttachDecision({
      price: 499,
      role: "ORGANIZER",
      alreadyAttached: true,
      paymentUnlocked: false,
    });
    assert.equal(decision.allowed, true);
    assert.equal(decision.reason, "already-attached");
  });

  it("exposes a payment-required error", () => {
    const err = new PackageAttachError();
    assert.equal(err.status, 402);
    assert.equal(err.message, PAID_PACKAGE_ATTACH_REFUSAL);
  });

  it("unlocks a paid package only when payment metadata names that package", () => {
    const growth = { id: "pkg-growth", slug: "growth" };
    assert.equal(paymentMetadataUnlocksPackage(null, growth), false);
    assert.equal(paymentMetadataUnlocksPackage({}, growth), false);
    assert.equal(paymentMetadataUnlocksPackage({ packageSlug: "premium" }, growth), false);
    assert.equal(paymentMetadataUnlocksPackage({ packageSlug: "growth" }, growth), true);
    assert.equal(paymentMetadataUnlocksPackage({ packageId: "pkg-growth" }, growth), true);
  });
});
