import test from "node:test";
import assert from "node:assert/strict";
import { assertCampaignSalesEntitlement, assertPremiumDesignEntitlement, writeIssuanceEntitled } from "../sales-activation";

test("sales require package capacity or authorized entitlement", () => {
  assert.doesNotThrow(() =>
    assertCampaignSalesEntitlement({
      packageTicketLimit: 100,
      eligibilityJson: "{}",
      soldCount: 0,
    })
  );
  const entitled = writeIssuanceEntitled("{}", true);
  assert.doesNotThrow(() =>
    assertCampaignSalesEntitlement({
      packageTicketLimit: null,
      eligibilityJson: entitled,
      soldCount: 0,
    })
  );
  assert.throws(
    () =>
      assertCampaignSalesEntitlement({
        packageTicketLimit: null,
        eligibilityJson: "{}",
        soldCount: 0,
      }),
    /Issuance allowance required/
  );
  assert.doesNotThrow(() =>
    assertCampaignSalesEntitlement({
      packageTicketLimit: null,
      eligibilityJson: "{}",
      soldCount: 3,
    })
  );
});

test("premium ticket designs require a purchase, package capacity, or authorized entitlement", () => {
  assert.doesNotThrow(() =>
    assertPremiumDesignEntitlement({
      premiumTemplateIds: [],
      purchasedTemplateIds: [],
      packageTicketLimit: null,
      issuanceEntitled: false,
    })
  );
  assert.throws(
    () =>
      assertPremiumDesignEntitlement({
        premiumTemplateIds: ["elite-noir-crest"],
        purchasedTemplateIds: [],
        packageTicketLimit: null,
        issuanceEntitled: false,
      }),
    /template purchase or an event package/
  );
  assert.doesNotThrow(() =>
    assertPremiumDesignEntitlement({
      premiumTemplateIds: ["elite-noir-crest"],
      purchasedTemplateIds: ["elite-noir-crest"],
      packageTicketLimit: null,
      issuanceEntitled: false,
    })
  );
  assert.doesNotThrow(() =>
    assertPremiumDesignEntitlement({
      premiumTemplateIds: ["elite-noir-crest"],
      purchasedTemplateIds: [],
      packageTicketLimit: 500,
      issuanceEntitled: false,
    })
  );
  assert.doesNotThrow(() =>
    assertPremiumDesignEntitlement({
      premiumTemplateIds: ["elite-noir-crest"],
      purchasedTemplateIds: [],
      packageTicketLimit: 0,
      issuanceEntitled: true,
    })
  );
});